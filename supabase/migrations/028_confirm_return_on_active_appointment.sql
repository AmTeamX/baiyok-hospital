-- Record attendance against the replacement appointment when a case has one.
create or replace function public.confirm_return_manually(
  p_follow_up_id uuid,
  p_actor_id uuid,
  p_note text,
  p_expected_version integer
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor_role public.app_role;
  v_actor_unit uuid;
  v_follow_up public.follow_ups;
  v_attendance_id uuid;
begin
  select role, service_unit_id into v_actor_role, v_actor_unit
  from public.profiles
  where id = p_actor_id and active = true;

  if v_actor_role is null or v_actor_role not in ('admin', 'nurse') then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select * into v_follow_up from public.follow_ups where id = p_follow_up_id for update;
  if not found then
    raise exception 'follow_up_not_found' using errcode = 'P0002';
  end if;

  if not exists (
    select 1
    from public.appointments a
    join public.patients p on p.id = a.patient_id
    where a.id = v_follow_up.appointment_id
      and p.service_unit_id = v_actor_unit
  ) then
    raise exception 'follow_up_forbidden' using errcode = '42501';
  end if;

  if v_follow_up.status in ('returned', 'closed') then
    raise exception 'follow_up_not_open' using errcode = 'P0006';
  end if;

  if v_follow_up.version <> p_expected_version then
    raise exception 'version_conflict' using errcode = 'P0004';
  end if;

  v_attendance_id := coalesce(v_follow_up.new_appointment_id, v_follow_up.appointment_id);

  update public.appointments
  set status = 'attended',
      attended_at = coalesce(attended_at, now()),
      attendance_source = 'manual',
      missed_marked_at = null,
      updated_at = now()
  where id = v_attendance_id
    and patient_id = (select patient_id from public.appointments where id = v_follow_up.appointment_id)
    and status <> 'cancelled'
    and superseded_by_appointment_id is null;

  if not found then
    raise exception 'attendance_appointment_not_available' using errcode = 'P0006';
  end if;

  perform public.close_follow_up_on_attendance(v_follow_up.appointment_id, 'manual', p_actor_id, p_note);

  return jsonb_build_object(
    'follow_up_id', p_follow_up_id,
    'version', v_follow_up.version + 1,
    'status', 'returned'
  );
end;
$$;
