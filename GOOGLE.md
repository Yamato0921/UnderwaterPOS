# Activar Google y Gmail en Underwater POS

El acceso local y las invitaciones QR funcionan sin Google. Para conectar las funciones externas necesitas una cuenta autorizada de Google Cloud. Conserva tu contraseña local para entrar sin Internet.

## 1. Configurar el proyecto

1. En el PC entra en [Google Cloud](https://console.cloud.google.com/projectcreate). Crea o selecciona el proyecto del POS. Evita usar un proyecto que pertenezca a otra aplicación.
2. Habilita la [API de Gmail](https://console.cloud.google.com/apis/library/gmail.googleapis.com). Configura el nombre de la aplicación y el correo de soporte en [Google Auth Platform](https://console.cloud.google.com/auth/overview). Elige la audiencia que corresponda. Si está en pruebas, añade las cuentas de Google que participarán, incluido el remitente.
3. En [Acceso a los datos](https://console.cloud.google.com/auth/scopes) revisa los permisos de identidad openid, correo y envío https://www.googleapis.com/auth/gmail.send. El POS pide el permiso de envío solo al conectar el remitente.
4. Crea un [cliente OAuth](https://console.cloud.google.com/auth/clients) de tipo **Aplicación web**. En **URI de redireccionamiento autorizados** registra estas dos líneas por separado y sin barra adicional al final.

```text
http://127.0.0.1:3010/api/google/callback
http://127.0.0.1:3000/api/google/callback
```

5. Descarga el JSON del cliente web y guárdalo en un lugar privado. No lo envíes por chat. Si Google exige una revisión para la audiencia elegida, complétala antes de ampliar el uso.

## 2. Conectar el POS

1. Empieza en [Ensayo](http://127.0.0.1:3010/). Entra con el propietario de Underwater, abre **Mi cuenta → Equipo y permisos → Google y Gmail**, elige el JSON, confirma tu contraseña del POS y pulsa **Guardar cliente de Google**.
2. Vuelve a entrar al negocio y pulsa **Conectar Gmail** en ese mismo apartado. Elige la cuenta remitente y autoriza el envío. Gmail se conecta por negocio. El remitente de Underwater también atiende verificación y recuperación para esta instalación.
3. Para conservar tu usuario existente, entra en **Mi perfil → Vincular Google** y confirma tu contraseña local. Vincular sustituye el correo de recuperación por el verificado con Google. Para cuentas nuevas usa **Continuar con Google** y completa el registro local.
4. Si prefieres el acceso local, guarda tu correo en **Mi perfil**, solicita un código y confírmalo. Prueba **¿Olvidaste tu contraseña?** con una cuenta de ensayo y un buzón que controles. El código vence en 15 minutos y cambiar la clave cierra las sesiones.
5. Repite la configuración en [Caja real](http://127.0.0.1:3000/) cuando hayas comprobado el envío. Ensayo y caja son independientes. Incluso en ensayo, conectar Gmail permite enviar correo real.

El acceso Google está habilitado para el PC con el cliente configurado. En el acceso móvil privado de esta beta utiliza usuario y contraseña. No registres la IP privada del teléfono como dirección de retorno.

## 3. Invitar

- **Correo**. En Equipo y permisos escribe la dirección y elige el cargo. El mensaje lleva un código de siete días. La persona debe guardar el mismo correo en su perfil. Si Gmail no confirma el envío, comparte el código de forma privada o cancela la invitación.
- **QR**. En Equipo y permisos abre Invitar por QR y elige mesero o cajero. Muestra el código solo a esa persona. Desde su panel personal en el mismo entorno debe elegir Leer invitación QR, tomar o seleccionar la foto, comprobar los datos y aceptar. También puede pegar el código. Vence en 15 minutos y permite un único uso. Los cajeros entran desde el PC.
- **ID**. Las invitaciones por ID aparecen directamente en el panel. Para administradores usa ID o correo.

## Cuidado de las credenciales

El cliente y la autorización de Gmail se guardan en archivos privados de la carpeta data junto a cada base. No se incluyen en los respaldos SQLite. Restringe el acceso al PC y no compartas la carpeta. Desconectar Gmail retira la autorización guardada localmente. También puedes retirar el acceso desde [tu cuenta Google](https://myaccount.google.com/connections). Si caduca la autorización, vuelve a conectar el remitente.

Documentación de Google sobre [OAuth para aplicaciones web](https://developers.google.com/identity/protocols/oauth2/web-server) y [envío desde Gmail](https://developers.google.com/workspace/gmail/api/guides/sending).
