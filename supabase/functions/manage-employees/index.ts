// Edge Function: manage-employees
// Crea, actualiza, suspende, reactiva y restablece contraseñas de empleados
// de forma segura en el servidor usando SUPABASE_SERVICE_ROLE_KEY.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const authHeader = req.headers.get('Authorization');

    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'No autorizado' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);
    const token = authHeader.replace('Bearer ', '');
    const { data: { user: caller }, error: authErr } = await adminClient.auth.getUser(token);

    if (authErr || !caller) {
      return new Response(JSON.stringify({ error: 'Sesión inválida' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { data: callerProfile } = await adminClient
      .from('profiles')
      .select('id, role, business_id, is_active, full_name')
      .eq('id', caller.id)
      .single();

    if (!callerProfile || !callerProfile.is_active || !['business_admin', 'superadmin'].includes(callerProfile.role)) {
      return new Response(JSON.stringify({ error: 'Permisos insuficientes' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const body = await req.json();
    const { action } = body;

    if (action === 'create') {
      const { email, password, full_name, username, phone, role, business_id, can_open_close_cash } = body;
      const targetBusinessId = callerProfile.role === 'superadmin' ? business_id : callerProfile.business_id;

      if (!targetBusinessId || !email || !password || !full_name || !username || !role) {
        return new Response(JSON.stringify({ error: 'Faltan campos obligatorios' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      if (role === 'superadmin' && callerProfile.role !== 'superadmin') {
        return new Response(JSON.stringify({ error: 'No puedes asignar rol superadmin' }), {
          status: 403,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const { data: createdAuth, error: createUserErr } = await adminClient.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name, username, role },
      });

      if (createUserErr || !createdAuth.user) {
        return new Response(JSON.stringify({ error: createUserErr?.message || 'Error al crear usuario' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const userId = createdAuth.user.id;

      const { error: profErr } = await adminClient.from('profiles').insert({
        id: userId,
        business_id: role === 'superadmin' ? null : targetBusinessId,
        role,
        full_name,
        username: username.toLowerCase().trim(),
        email,
        phone: phone || null,
        must_change_password: true,
        is_active: true,
      });

      if (profErr) {
        await adminClient.auth.admin.deleteUser(userId);
        return new Response(JSON.stringify({ error: profErr.message }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      if (role !== 'superadmin') {
        await adminClient.from('employees').insert({
          business_id: targetBusinessId,
          profile_id: userId,
          role,
          status: 'active',
          can_open_close_cash: Boolean(can_open_close_cash ?? (role === 'cashier' || role === 'business_admin')),
          created_by: caller.id,
        });
      }

      await adminClient.from('audit_logs').insert({
        business_id: targetBusinessId,
        user_id: caller.id,
        user_name: callerProfile.full_name,
        user_role: callerProfile.role,
        action: 'employee_created',
        module: 'employees',
        record_id: userId,
        after_data: { email, username, role, full_name },
      });

      return new Response(JSON.stringify({ status: 'ok', user_id: userId }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (action === 'reset_password') {
      const { user_id, new_password } = body;
      const { data: targetProf } = await adminClient.from('profiles').select('business_id').eq('id', user_id).single();

      if (!targetProf || (callerProfile.role !== 'superadmin' && targetProf.business_id !== callerProfile.business_id)) {
        return new Response(JSON.stringify({ error: 'Acceso denegado' }), {
          status: 403,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const { error: resetErr } = await adminClient.auth.admin.updateUserById(user_id, { password: new_password });
      if (resetErr) throw resetErr;

      await adminClient.from('profiles').update({ must_change_password: true }).eq('id', user_id);

      await adminClient.from('audit_logs').insert({
        business_id: targetProf.business_id,
        user_id: caller.id,
        user_name: callerProfile.full_name,
        user_role: callerProfile.role,
        action: 'employee_password_reset',
        module: 'employees',
        record_id: user_id,
      });

      return new Response(JSON.stringify({ status: 'ok' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (action === 'set_status') {
      const { user_id, status } = body; // 'active' | 'suspended' | 'inactive'
      const { data: targetProf } = await adminClient.from('profiles').select('business_id, role').eq('id', user_id).single();

      if (!targetProf || (callerProfile.role !== 'superadmin' && targetProf.business_id !== callerProfile.business_id)) {
        return new Response(JSON.stringify({ error: 'Acceso denegado' }), {
          status: 403,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const isActive = status === 'active';
      await adminClient.from('profiles').update({ is_active: isActive }).eq('id', user_id);
      await adminClient.from('employees').update({ status }).eq('profile_id', user_id);

      await adminClient.from('audit_logs').insert({
        business_id: targetProf.business_id,
        user_id: caller.id,
        user_name: callerProfile.full_name,
        user_role: callerProfile.role,
        action: 'employee_status_changed',
        module: 'employees',
        record_id: user_id,
        after_data: { status },
      });

      return new Response(JSON.stringify({ status: 'ok' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify({ error: 'Acción no soportada' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: (err as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
