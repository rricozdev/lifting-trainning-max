# TrainningMax Cast

Control en vivo de concurso de levantamiento de pesas con Next.js (App Router), Supabase y exportación a Excel.

## Rutas

- `/` Panel de mesa protegido con PIN.
- `/publico` Vista pública de solo lectura con actualización Realtime.

## Variables de entorno

Crear `.env.local` (o configurar en Vercel):

```env
NEXT_PUBLIC_SUPABASE_URL=https://TU-PROYECTO.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=TU_ANON_KEY
NEXT_PUBLIC_ADMIN_PIN=1234
```

`NEXT_PUBLIC_ADMIN_PIN` es opcional. Si no se define, el PIN por defecto es `1234`.

## Supabase

1. Crear proyecto en Supabase.
2. Abrir **SQL Editor** y ejecutar `supabase/schema.sql`.
3. Confirmar que Realtime esté habilitado para `participantes` e `intentos` (el SQL lo agrega a `supabase_realtime`).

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
2. Agregar las variables `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` y `NEXT_PUBLIC_ADMIN_PIN`.
3. Deploy. El proyecto usa detección automática de Next.js.

## Resiliencia sin internet

Cada cambio se guarda primero en `localStorage` y se encola. Al recuperar conexión, la cola se sincroniza con Supabase en orden. El panel muestra `Sincronizado` o `Pendiente (N)`.

## PIN

El PIN protege la interfaz de captura y edición en el navegador. Para seguridad fuerte a nivel de base de datos se recomienda migrar a Supabase Auth y políticas RLS por usuario autenticado.
