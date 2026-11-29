create table public.reschedule_slots (
  service_unit_id uuid not null references public.service_units(id) on delete cascade,
  appointment_at timestamptz not null,
  primary key (service_unit_id, appointment_at)
);
alter table public.reschedule_slots enable row level security;

alter table public.patient_requests add column requested_appointment_at timestamptz;
