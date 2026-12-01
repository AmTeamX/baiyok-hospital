-- Extra appointment details captured by staff when creating or managing an appointment.
alter table public.appointments
  add column if not exists appointment_reason text,
  add column if not exists instructions text,
  add column if not exists note text;
