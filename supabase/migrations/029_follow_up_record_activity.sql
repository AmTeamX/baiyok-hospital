-- Keep every submitted follow-up record in the append-only activity timeline.
-- The note is a complete snapshot so later edits to the case do not rewrite history.
create or replace function public.update_follow_up(
  p_follow_up_id uuid,
  p_expected_version integer,
  p_actor_id uuid,
  p_status text,
  p_priority text,
  p_missed_reason text,
  p_reason_note text,
  p_counselling_note text,
  p_closure_reason text
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor_role public.app_role;
  v_actor_unit uuid;
  v_follow_up public.follow_ups;
  v_status public.follow_up_status;
  v_priority text;
  v_activity_note text;
begin
  select role, service_unit_id into v_actor_role, v_actor_unit
  from public.profiles
  where id = p_actor_id and active = true;

  if v_actor_role not in ('admin', 'nurse') then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select * into v_follow_up from public.follow_ups where id = p_follow_up_id;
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

  if v_follow_up.version <> p_expected_version then
    raise exception 'version_conflict' using errcode = 'P0004';
  end if;

  v_status := case
    when p_status in ('pending','assigned','contacted','rescheduled','returned','closed')
      then p_status::public.follow_up_status
    else v_follow_up.status
  end;
  v_priority := case when p_priority in ('normal','high','urgent') then p_priority else v_follow_up.priority end;

  update public.follow_ups
  set status = v_status,
      priority = v_priority,
      missed_reason = p_missed_reason,
      reason_note = p_reason_note,
      counselling_note = p_counselling_note,
      closure_reason = p_closure_reason,
      version = version + 1,
      updated_at = now()
  where id = p_follow_up_id;

  v_activity_note := concat_ws(E'\n',
    'สถานะเคส: ' || case v_status
      when 'pending' then 'รอติดตาม'
      when 'assigned' then 'กำลังติดตาม'
      when 'contacted' then 'กำลังติดตาม (ติดต่อแล้ว)'
      when 'rescheduled' then 'นัดใหม่แล้ว'
      when 'returned' then 'กลับมารับบริการ'
      when 'closed' then 'ปิดเคส'
    end,
    'ความเร่งด่วน: ' || case v_priority when 'normal' then 'ปกติ' when 'high' then 'สูง' when 'urgent' then 'ด่วน' end,
    'สาเหตุที่ขาดนัด: ' || coalesce(nullif(btrim(p_missed_reason), ''), 'ไม่ระบุ'),
    'รายละเอียดเพิ่มเติม: ' || coalesce(nullif(btrim(p_reason_note), ''), 'ไม่ระบุ'),
    'บันทึกคำปรึกษา: ' || coalesce(nullif(btrim(p_counselling_note), ''), 'ไม่ระบุ'),
    'เหตุผลการปิดเคส: ' || coalesce(nullif(btrim(p_closure_reason), ''), 'ไม่ระบุ')
  );

  insert into public.follow_up_activities (follow_up_id, activity_type, note, performed_by)
  values (p_follow_up_id, 'follow_up_recorded', v_activity_note, p_actor_id);

  insert into public.audit_logs (actor_id, actor_role, service_unit_id, action, entity_type, entity_id, before_data, after_data)
  values (
    p_actor_id, v_actor_role, v_actor_unit, 'follow_up_updated', 'follow_up', p_follow_up_id,
    jsonb_build_object('version', p_expected_version, 'status', v_follow_up.status, 'priority', v_follow_up.priority),
    jsonb_build_object('status', v_status, 'priority', v_priority, 'missed_reason', p_missed_reason, 'closure_reason', p_closure_reason)
  );

  return jsonb_build_object(
    'follow_up_id', p_follow_up_id,
    'version', v_follow_up.version + 1,
    'status', v_status,
    'priority', v_priority
  );
end;
$$;

revoke all on function public.update_follow_up(uuid, integer, uuid, text, text, text, text, text, text) from public;
grant execute on function public.update_follow_up(uuid, integer, uuid, text, text, text, text, text, text) to service_role;
