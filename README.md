# TrainningMax Cast

Control en vivo de concurso de levantamiento de pesas con Next.js (App Router), Supabase Auth, Realtime y exportación a Excel.

## Rutas

- `/` Panel de mesa con login de Supabase Auth.
- `/publico` Vista pública de solo lectura con actualización Realtime.

## Variables de entorno

Crear `.env.local` (o configurar en Vercel) sin prefijo `NEXT_PUBLIC_`:

```env
SUPABASE_URL=https://TU-PROYECTO.supabase.co
SUPABASE_ANON_KEY=TU_ANON_KEY
```

Las variables se leen solo en el servidor para las rutas API. El navegador recibe la URL y anon key por `/api/config` únicamente para Realtime.

## Supabase

1. Crear proyecto en Supabase.
2. Abrir **SQL Editor** y ejecutar `supabase/schema.sql`.
3. Confirmar que Realtime esté habilitado para `participantes` e `intentos`.
4. En **Authentication > Users**, crear el usuario administrador con correo y contraseña, o invitar usuarios autorizados.
5. No es necesario desactivar confirmación de email para usuarios creados desde el dashboard.

## Login

- El login usa `supabase.auth.signInWithPassword` desde el servidor (`/api/auth/login`).
- La sesión se guarda en cookies HttpOnly mediante `@supabase/ssr`.
- `/api/sync` valida el usuario autenticado antes de escribir.
- Las políticas RLS permiten escritura solo al rol `authenticated`; el público `anon` solo puede leer.
- El botón **Cerrar sesión** invoca `/api/auth/logout`.

## Desarrollo

```bash
npm install
npm run dev
```

## Producción / Vercel

```bash
npm run build
npm start
```

Despliegue en Vercel:

1. Importar el repositorio en Vercel.
2. Agregar las variables `SUPABASE_URL` y `SUPABASE_ANON_KEY`.
3. Deploy. El proyecto usa detección automática de Next.js.

## Resiliencia sin internet

Cada cambio se guarda primero en `localStorage` y se encola. Al recuperar conexión, la cola se envía a `/api/sync`, que valida la sesión y escribe en Supabase. El panel muestra `Sincronizado` o `Pendiente (N)`.
