create function public.dashboard_follow_up_counts()
returns table (tracked bigint, rescheduled bigint, returned bigint, attended_on_date bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    count(*) filter (where status <> 'pending'),
    count(*) filter (where status = 'rescheduled'),
    count(*) filter (where returned_confirmed_at is not null),
    (
      select count(*)
      from public.appointments a
      where a.status = 'attended'
        and (a.attended_at at time zone 'Asia/Bangkok')::date
          = (a.appointment_at at time zone 'Asia/Bangkok')::date
    )
  from public.follow_ups;
$$;

revoke execute on function public.dashboard_follow_up_counts() from public, anon;
grant execute on function public.dashboard_follow_up_counts() to authenticated;
