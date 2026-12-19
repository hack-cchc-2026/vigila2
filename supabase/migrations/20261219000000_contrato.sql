-- Vigila2 · Contrato común (ver ideas/plan-maestro.md §5)
-- Cualquier cambio a este archivo va en un PR propio, revisado por el equipo.

create extension if not exists pgcrypto;

-- Zonas del mapa 2D: acopios, bodega, frentes y pisos (polígono en metros sobre el DXF)
create table zonas (
  id          text primary key,             -- ej: 'acopio-a', 'piso-3'
  nombre      text not null,
  tipo        text not null check (tipo in ('acopio','bodega','frente','piso','faena')),
  piso        int,
  poligono    jsonb not null default '[]',  -- [[x,y], ...] en metros
  estado      text not null default 'verde' check (estado in ('verde','amarillo','rojo'))
);

-- Stock por material y zona
create table inventario (
  id          uuid primary key default gen_random_uuid(),
  material    text not null,                -- ej: 'plancha-yeso-carton-15mm'
  unidad      text not null,
  zona_id     text references zonas(id),
  stock       numeric not null default 0,
  reservado   numeric not null default 0,
  actualizado timestamptz not null default now(),
  unique (material, zona_id)
);

-- Qué pide cada actividad del Gantt (desde cubicaciones; si falta, se pregunta a la OT)
create table necesidades (
  id          uuid primary key default gen_random_uuid(),
  actividad   text not null,                -- EDT del Gantt, ej: '4.3.1'
  descripcion text not null,
  material    text not null,
  cantidad    numeric not null,
  fecha       date not null,
  zona_id     text references zonas(id)
);

-- Entradas y salidas de material, siempre con evidencia
create table movimientos (
  id          uuid primary key default gen_random_uuid(),
  material    text not null,
  zona_id     text references zonas(id),
  cantidad    numeric not null,             -- + entrada, - salida
  origen      text not null check (origen in ('guia','vale','qr','camara','manual')),
  confirmado  boolean not null default false,
  evidencia   text[] not null default '{}', -- rutas en Storage, ids de guía
  creado      timestamptz not null default now()
);

create table restricciones (
  id              uuid primary key default gen_random_uuid(),
  tipo            text not null,            -- material, informacion, permiso, equipo...
  descripcion     text not null,
  zona_id         text references zonas(id),
  actividad       text,
  responsable     text,                     -- rol, no datos personales
  fecha_requerida date,
  estado          text not null default 'abierta' check (estado in ('abierta','en_riesgo','liberada')),
  evidencia       text[] not null default '{}',
  creado          timestamptz not null default now()
);

create table avisos (
  id        uuid primary key default gen_random_uuid(),
  que       text not null,
  zona_id   text references zonas(id),
  peligro   boolean not null default false,
  medios    text[] not null default '{}',   -- foto/audio en Storage
  rol       text,                           -- capataz, bodega, calidad, prevencion
  estado    text not null default 'abierto' check (estado in ('abierto','contenido','cerrado')),
  creado    timestamptz not null default now()
);

-- Lo que el agente pregunta en el mapa o por WhatsApp
create table preguntas (
  id         uuid primary key default gen_random_uuid(),
  agente     text not null,
  zona_id    text references zonas(id),
  texto      text not null,
  opciones   text[] not null,
  respuesta  text,
  caso_id    text,
  creado     timestamptz not null default now(),
  respondido timestamptz
);

-- Lo que firma una persona (thread de LangGraph en caso_id)
create table aprobaciones (
  id        uuid primary key default gen_random_uuid(),
  caso_id   text not null,
  resumen   text not null,
  propuesta jsonb not null,
  decision  text check (decision in ('aprobada','corregida','rechazada')),
  nota      text,
  creado    timestamptz not null default now(),
  decidido  timestamptz
);

-- Todo lo que entra al sistema; un webhook llama al orquestador
create table eventos (
  id      uuid primary key default gen_random_uuid(),
  tipo    text not null,
  datos   jsonb not null default '{}',
  caso_id text,
  creado  timestamptz not null default now()
);

create table auditoria (
  id      uuid primary key default gen_random_uuid(),
  agente  text not null,
  caso_id text,
  accion  text not null,
  datos   jsonb not null default '{}',
  porque  text,
  creado  timestamptz not null default now()
);

-- Seguridad: RLS en todo. Las escrituras pasan por las Edge Functions (service role).
-- El front (anon) solo lee lo que muestra el mapa. Datos de demo ficticios.
alter table zonas         enable row level security;
alter table inventario    enable row level security;
alter table necesidades   enable row level security;
alter table movimientos   enable row level security;
alter table restricciones enable row level security;
alter table avisos        enable row level security;
alter table preguntas     enable row level security;
alter table aprobaciones  enable row level security;
alter table eventos       enable row level security;
alter table auditoria     enable row level security;

create policy "mapa lee zonas"         on zonas         for select to anon using (true);
create policy "mapa lee inventario"    on inventario    for select to anon using (true);
create policy "mapa lee restricciones" on restricciones for select to anon using (true);
create policy "mapa lee avisos"        on avisos        for select to anon using (true);
create policy "mapa lee preguntas"     on preguntas     for select to anon using (true);
create policy "mapa lee aprobaciones"  on aprobaciones  for select to anon using (true);

-- Realtime: el mapa se actualiza solo
alter publication supabase_realtime add table zonas, inventario, restricciones, avisos, preguntas, aprobaciones;
