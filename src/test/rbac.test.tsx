import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    session: { user: { id: 'u1' } },
    profile: {
      id: 'u1',
      business_id: 'b1',
      role: 'waiter',
      full_name: 'Mesero Prueba',
      username: 'mesero1',
      email: 'mesero@underwater.com',
      must_change_password: false,
      is_active: true,
    },
    business: { id: 'b1', name: 'UNDERWATER', status: 'active' },
    loading: false,
    signOut: vi.fn(),
  }),
}));

describe('ProtectedRoute RBAC', () => {
  it('redirects waiter away from business_admin routes', () => {
    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <Routes>
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute allowedRoles={['business_admin']}>
                <div>Panel Admin Privado</div>
              </ProtectedRoute>
            }
          />
          <Route path="/tables" element={<div>Vista Mesas</div>} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.queryByText('Panel Admin Privado')).not.toBeInTheDocument();
    expect(screen.getByText('Vista Mesas')).toBeInTheDocument();
  });

  it('allows waiter to access /tables', () => {
    render(
      <MemoryRouter initialEntries={['/tables']}>
        <Routes>
          <Route
            path="/tables"
            element={
              <ProtectedRoute allowedRoles={['business_admin', 'cashier', 'waiter']}>
                <div>Vista Mesas</div>
              </ProtectedRoute>
            }
          />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText('Vista Mesas')).toBeInTheDocument();
  });
});
