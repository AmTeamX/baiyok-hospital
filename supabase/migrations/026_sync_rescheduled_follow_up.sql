create or replace function public.sync_rescheduled_follow_up()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  update public.follow_ups
  set status = 'rescheduled',
      version = version + 1,
      updated_at = now()
  where appointment_id = new.id
    and status not in ('rescheduled', 'returned', 'closed');

  return new;
end;
$$;

-- Both staff appointment screens move appointments in place. Synchronize the
-- existing case in the same transaction, only when the appointment time moves.
create trigger appointments_sync_rescheduled_follow_up
after update of appointment_at on public.appointments
for each row
when (new.status = 'scheduled' and old.appointment_at is distinct from new.appointment_at)
execute function public.sync_rescheduled_follow_up();
