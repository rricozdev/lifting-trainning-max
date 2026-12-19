# TrainningMax Cast

Control en vivo de concurso de levantamiento de pesas con Next.js (App Router), Supabase y exportación a Excel.

## Rutas

- `/` Panel de mesa protegido con PIN.
- `/publico` Vista pública de solo lectura con actualización Realtime.

## Variables de entorno

Crear `.env.local` (o configurar en Vercel) sin prefijo `NEXT_PUBLIC_`:

```env
SUPABASE_URL=https://TU-PROYECTO.supabase.co
SUPABASE_ANON_KEY=TU_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY=
ADMIN_PIN=1234
```

- `SUPABASE_URL` y `SUPABASE_ANON_KEY` son obligatorias.
- `SUPABASE_SERVICE_ROLE_KEY` es opcional; si existe, las escrituras del servidor la usan.
- `ADMIN_PIN` es opcional; si no se define, el PIN por defecto es `1234`.

Las variables se leen solo en el servidor. El navegador nunca usa `NEXT_PUBLIC_`.

## Supabase

1. Crear proyecto en Supabase.
2. Abrir **SQL Editor** y ejecutar `supabase/schema.sql`.
3. Confirmar que Realtime esté habilitado para `participantes` e `intentos` (el SQL los agrega a `supabase_realtime`).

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
2. Agregar las variables `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `ADMIN_PIN` y opcionalmente `SUPABASE_SERVICE_ROLE_KEY`.
3. Deploy. El proyecto usa detección automática de Next.js.

## Resiliencia sin internet

Cada cambio se guarda primero en `localStorage` y se encola. Al recuperar conexión, la cola se envía a `/api/sync`, que valida el PIN por cookie HttpOnly y escribe en Supabase. El panel muestra `Sincronizado` o `Pendiente (N)`.

## PIN

El PIN se valida en el servidor con `ADMIN_PIN` y se guarda una cookie HttpOnly firmada. Las escrituras pasan por `/api/sync`, que rechaza peticiones sin esa cookie. Para seguridad fuerte a nivel de base de datos se recomienda migrar a Supabase Auth y políticas RLS por usuario autenticado.
