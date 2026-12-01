-- Keep one replacement appointment per open case.
create or replace function public.reschedule_follow_up(
  p_follow_up_id uuid,
  p_appointment_at timestamptz,
  p_priority text,
  p_actor_id uuid
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor_role public.app_role;
  v_actor_unit uuid;
  v_follow_up public.follow_ups;
  v_appointment public.appointments;
  v_new_appointment_id uuid;
  v_priority text;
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

  select * into v_appointment from public.appointments where id = v_follow_up.appointment_id;
  if not found or not exists (
    select 1 from public.patients p where p.id = v_appointment.patient_id and p.service_unit_id = v_actor_unit
  ) then
    raise exception 'follow_up_forbidden' using errcode = '42501';
  end if;

  if v_follow_up.status in ('returned', 'closed')
    or v_follow_up.new_appointment_id is not null
    or v_appointment.superseded_by_appointment_id is not null
    or v_appointment.status in ('attended', 'cancelled') then
    raise exception 'case_cannot_create_replacement' using errcode = 'P0006';
  end if;

  if p_appointment_at is null or p_appointment_at <= now() then
    raise exception 'appointment_must_be_future' using errcode = '22023';
  end if;

  v_priority := case when p_priority in ('normal', 'high', 'urgent') then p_priority else 'normal' end;

  insert into public.appointments (patient_id, clinic, appointment_at, status, source_system)
  values (v_appointment.patient_id, v_appointment.clinic, p_appointment_at, 'scheduled', 'manual')
  returning id into v_new_appointment_id;

  update public.appointments
  set status = 'rescheduled', superseded_by_appointment_id = v_new_appointment_id, updated_at = now()
  where id = v_appointment.id;

  update public.follow_ups
  set new_appointment_id = v_new_appointment_id,
      status = 'rescheduled',
      priority = v_priority::text,
      version = version + 1,
      updated_at = now()
  where id = p_follow_up_id;

  insert into public.follow_up_activities (follow_up_id, activity_type, note, performed_by)
  values (p_follow_up_id, 'rescheduled', 'นัดใหม่โดยเจ้าหน้าที่', p_actor_id);

  insert into public.audit_logs (actor_id, actor_role, service_unit_id, action, entity_type, entity_id, after_data)
  values (
    p_actor_id, v_actor_role, v_actor_unit, 'follow_up_rescheduled', 'follow_up', p_follow_up_id,
    jsonb_build_object('new_appointment_id', v_new_appointment_id, 'priority', v_priority, 'appointment_at', p_appointment_at)
  );

  return jsonb_build_object(
    'follow_up_id', p_follow_up_id,
    'new_appointment_id', v_new_appointment_id,
    'priority', v_priority
  );
end;
$$;
