create function public.mark_today_appointment_arrived(p_appointment_id uuid, p_actor_id uuid)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  v_service_unit uuid;
  v_patient_id uuid;
  v_case_appointment_id uuid;
  v_now timestamptz := now();
  v_local_date date := (v_now at time zone 'Asia/Bangkok')::date;
begin
  select service_unit_id into v_service_unit
  from public.profiles
  where id = p_actor_id and active and role = 'admin';

  if v_service_unit is null then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  update public.appointments a
  set status = 'attended',
      attended_at = v_now,
      attendance_source = 'manual',
      missed_marked_at = null
  from public.patients p
  where a.id = p_appointment_id
    and p.id = a.patient_id and p.service_unit_id = v_service_unit
    and a.appointment_at >= (v_local_date::timestamp at time zone 'Asia/Bangkok')
    and a.appointment_at < ((v_local_date + 1)::timestamp at time zone 'Asia/Bangkok')
    and a.superseded_by_appointment_id is null
    and a.status in ('scheduled', 'rescheduled', 'missed')
  returning a.patient_id into v_patient_id;

  if not found then
    return false;
  end if;

  for v_case_appointment_id in
    select f.appointment_id
    from public.follow_ups f
    join public.appointments original on original.id = f.appointment_id
    where original.patient_id = v_patient_id
      and coalesce(f.new_appointment_id, f.appointment_id) = p_appointment_id
      and f.status not in ('returned', 'closed')
    order by f.id
    for update of f
  loop
    perform public.close_follow_up_on_attendance(v_case_appointment_id, 'manual', p_actor_id, 'ยืนยันจากเช็กอินนัดวันนี้');
  end loop;

  return true;
end;
$$;

revoke execute on function public.mark_today_appointment_arrived(uuid, uuid) from public, anon, authenticated;
grant execute on function public.mark_today_appointment_arrived(uuid, uuid) to service_role;
