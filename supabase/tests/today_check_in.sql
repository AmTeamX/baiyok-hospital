begin;
select plan(4);

insert into public.service_units (id, name)
values ('30000000-0000-4000-8000-000000000001', 'Test today check-in');
insert into auth.users (id, email)
values ('30000000-0000-4000-8000-000000000002', 'today-check-in@example.test');
insert into public.profiles (id, full_name, role, service_unit_id, active)
values ('30000000-0000-4000-8000-000000000002', 'Today check-in admin', 'admin', '30000000-0000-4000-8000-000000000001', true);
insert into public.patients (id, hn, full_name, service_unit_id)
values ('30000000-0000-4000-8000-000000000003', 'CHECK-IN-TEST', 'Check-in patient', '30000000-0000-4000-8000-000000000001');

insert into public.appointments (id, patient_id, appointment_at, clinic, status)
values
  ('30000000-0000-4000-8000-000000000004', '30000000-0000-4000-8000-000000000003', now() - interval '2 days', 'Test clinic', 'rescheduled'),
  ('30000000-0000-4000-8000-000000000005', '30000000-0000-4000-8000-000000000003', now(), 'Test clinic', 'scheduled');
update public.appointments
set superseded_by_appointment_id = '30000000-0000-4000-8000-000000000005'
where id = '30000000-0000-4000-8000-000000000004';
insert into public.follow_ups (id, appointment_id, new_appointment_id, status)
values ('30000000-0000-4000-8000-000000000006', '30000000-0000-4000-8000-000000000004', '30000000-0000-4000-8000-000000000005', 'rescheduled');

select ok(public.mark_today_appointment_arrived('30000000-0000-4000-8000-000000000005', '30000000-0000-4000-8000-000000000002'), 'today check-in succeeds');
select is((select status::text from public.appointments where id = '30000000-0000-4000-8000-000000000005'), 'attended', 'replacement appointment is attended');
select ok((select status = 'returned' and returned_confirmed_at is not null from public.follow_ups where id = '30000000-0000-4000-8000-000000000006'), 'the original case records the return');
select is(public.mark_today_appointment_arrived('30000000-0000-4000-8000-000000000005', '30000000-0000-4000-8000-000000000002'), false, 'repeated check-in does not record another return');

select * from finish();
rollback;
