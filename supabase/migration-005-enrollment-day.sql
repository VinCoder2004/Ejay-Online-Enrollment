-- Migration 005: automatic ENROLLMENT-DAY schedule (run AFTER migration-004). Safe to re-run.
-- Reuses exam_slots / exam_bookings with a "kind" column: 'exam' (admission test) or 'enrollment'.
-- Who gets an enrollment day: applicants whose stage is 'qualified' and continuing students,
-- once they have submitted their requirements.

-- 1. Kind column on slots and bookings (existing rows are exam rows)
alter table exam_slots add column if not exists kind text not null default 'exam'
  check (kind in ('exam','enrollment'));
alter table exam_bookings add column if not exists kind text not null default 'exam'
  check (kind in ('exam','enrollment'));

-- Exam and enrollment batches may share a venue and time
alter table exam_slots drop constraint if exists exam_slots_campus_venue_slot_date_start_time_key;
create unique index if not exists exam_slots_unique_batch
  on exam_slots (kind, campus, venue, slot_date, start_time);

-- One active booking per enrollment PER KIND (one exam, one enrollment day)
drop index if exists one_active_booking;
create unique index if not exists one_active_booking_kind
  on exam_bookings (enrollment_id, kind) where status = 'reserved';

-- 2. Open slots of a kind. Exam batches must start 2+ days ahead, enrollment batches 1+ day ahead.
drop function if exists exam_slots_open(text);
create or replace function exam_slots_open(p_campus text, p_kind text default 'exam')
returns table (id uuid, campus text, venue text, room text, slot_date date, start_time time,
               end_time time, capacity int, seats_left int)
language sql stable security definer set search_path = public as
$$
  select s.id, s.campus, s.venue, s.room, s.slot_date, s.start_time, s.end_time, s.capacity,
         greatest(s.capacity - (select count(*) from exam_bookings b where b.slot_id = s.id and b.status = 'reserved'), 0)::int
  from exam_slots s
  where s.is_open
    and s.kind = p_kind
    and s.campus = p_campus
    and (s.slot_date + s.start_time) >
        (now() at time zone 'Asia/Manila') + case when p_kind = 'enrollment' then interval '1 day' else interval '2 days' end
  order by s.slot_date, s.start_time
$$;

-- 3. Assign the earliest open batch of the requested kind (first come, first served)
drop function if exists book_next_exam_slot(uuid);
create or replace function book_next_exam_slot(p_enrollment uuid, p_kind text default 'exam')
returns uuid
language plpgsql security definer set search_path = public as
$$
declare
  e enrollments%rowtype;
  s exam_slots%rowtype;
  taken int;
  bid uuid;
  lead interval;
begin
  if p_kind not in ('exam','enrollment') then raise exception 'bad_kind'; end if;
  select * into e from enrollments where id = p_enrollment and user_id = auth.uid();
  if not found then raise exception 'not_found'; end if;
  if e.campus is null then raise exception 'no_campus'; end if;

  if p_kind = 'exam' then
    if e.type = 'continuing' then raise exception 'not_applicable'; end if;
  else
    if e.status not in ('submitted','approved') then raise exception 'not_submitted'; end if;
    if e.type <> 'continuing' and e.stage <> 'qualified' then raise exception 'not_qualified'; end if;
  end if;

  select id into bid from exam_bookings
  where enrollment_id = p_enrollment and kind = p_kind and status = 'reserved';
  if bid is not null then return bid; end if;

  lead := case when p_kind = 'enrollment' then interval '1 day' else interval '2 days' end;

  for s in
    select * from exam_slots
    where is_open and kind = p_kind and campus = e.campus
      and (slot_date + start_time) > (now() at time zone 'Asia/Manila') + lead
    order by slot_date, start_time
    for update
  loop
    select count(*) into taken from exam_bookings where slot_id = s.id and status = 'reserved';
    if taken < s.capacity then
      insert into exam_bookings (user_id, enrollment_id, slot_id, kind)
      values (auth.uid(), p_enrollment, s.id, p_kind) returning id into bid;
      if p_kind = 'exam' then
        perform set_config('app.allow_stage', '1', true);
        update enrollments set stage = 'reserved' where id = p_enrollment;
      end if;
      return bid;
    end if;
  end loop;

  raise exception 'no_slots';
end
$$;

revoke all on function exam_slots_open(text, text) from public, anon;
revoke all on function book_next_exam_slot(uuid, text) from public, anon;
grant execute on function exam_slots_open(text, text) to authenticated;
grant execute on function book_next_exam_slot(uuid, text) to authenticated;

-- 4. Staff helper, now with p_kind. Only usable from the SQL editor / dashboard.
drop function if exists generate_exam_slots(text, text, date, date, int, time[], int, int[]);
create or replace function generate_exam_slots(
  p_campus text, p_venue text, p_from date, p_to date, p_capacity int,
  p_times time[] default array['08:00','10:30','13:30']::time[],
  p_batch_minutes int default 120,
  p_days int[] default array[1,2,3,4,5,6],
  p_kind text default 'exam'
) returns int
language plpgsql set search_path = public as
$$
declare n int;
begin
  insert into exam_slots (campus, venue, slot_date, start_time, end_time, capacity, kind)
  select p_campus, p_venue, d::date, t, t + make_interval(mins => p_batch_minutes), p_capacity, p_kind
  from generate_series(p_from, p_to, interval '1 day') d
  cross join unnest(p_times) as t
  where extract(isodow from d)::int = any (p_days)
  on conflict do nothing;
  get diagnostics n = row_count;
  return n;
end
$$;
revoke all on function generate_exam_slots(text, text, date, date, int, time[], int, int[], text) from public, anon, authenticated;

-- 5. Open enrollment days for all four campuses, every day for a year (demo-friendly). Edit venues first.
--
-- select generate_exam_slots('Talisay (Main) Campus', 'One-Stop-Shop, Function Hall, 3rd Floor, ETG Building', current_date + 1, current_date + 365, 500, array['08:00','10:00','13:00','15:00']::time[], 120, array[1,2,3,4,5,6,7], 'enrollment');
-- select generate_exam_slots('Alijis Campus',         'Enrollment Area',  current_date + 1, current_date + 365, 500, array['08:00','10:00','13:00','15:00']::time[], 120, array[1,2,3,4,5,6,7], 'enrollment');
-- select generate_exam_slots('Binalbagan Campus',     'Enrollment Area',  current_date + 1, current_date + 365, 500, array['08:00','10:00','13:00','15:00']::time[], 120, array[1,2,3,4,5,6,7], 'enrollment');
-- select generate_exam_slots('Fortune Towne Campus',  'Enrollment Area',  current_date + 1, current_date + 365, 500, array['08:00','10:00','13:00','15:00']::time[], 120, array[1,2,3,4,5,6,7], 'enrollment');
