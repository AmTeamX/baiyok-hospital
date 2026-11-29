alter table public.appointments
  add column if not exists location text,
  add column if not exists confirmed_at timestamptz;

create table if not exists public.risk_assessments (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients(id) on delete cascade,
  age integer not null check (age between 35 and 70),
  sex text not null check (sex in ('female', 'male')),
  smoker boolean not null,
  diabetes boolean not null,
  sbp integer not null check (sbp between 70 and 250),
  assessment_mode text not null check (assessment_mode in ('lab', 'nonlab')),
  waist_cm numeric,
  height_cm numeric,
  total_cholesterol_mg_dl numeric,
  score numeric,
  model_version text,
  model_status text not null default 'awaiting_verified_model',
  measured_at timestamptz not null default now(),
  consent boolean not null default false,
  created_at timestamptz not null default now(),
  check (score is null or model_version is not null),
  check ((assessment_mode = 'lab' and total_cholesterol_mg_dl is not null and waist_cm is null and height_cm is null)
    or (assessment_mode = 'nonlab' and total_cholesterol_mg_dl is null and waist_cm is not null and height_cm is not null))
);

create table if not exists public.risk_perceptions (
  assessment_id uuid primary key references public.risk_assessments(id) on delete cascade,
  baseline_perception text not null check (baseline_perception in ('low', 'medium', 'high', 'unsure')),
  reflection_answer text,
  intent text,
  answered_at timestamptz not null default now()
);

create table if not exists public.appointment_events (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references public.appointments(id) on delete cascade,
  patient_id uuid not null references public.patients(id) on delete cascade,
  event_type text not null,
  event_at timestamptz not null default now(),
  actor text not null,
  unique (appointment_id, event_type, actor)
);

create index if not exists risk_assessments_patient_idx on public.risk_assessments(patient_id, created_at desc);
create index if not exists appointment_events_patient_idx on public.appointment_events(patient_id, event_at desc);
alter table public.risk_assessments enable row level security;
alter table public.risk_perceptions enable row level security;
alter table public.appointment_events enable row level security;
