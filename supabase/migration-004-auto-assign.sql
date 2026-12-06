-- Migration 004: automatic exam scheduling (run AFTER migration-003). Safe to re-run.
-- Applicants no longer pick a slot. When they confirm, the system gives them the earliest open batch
-- at their campus (first come, first served). Staff only choose the testing period.

-- 1. Applicants can no longer pick a specific slot
drop function if exists book_exam_slot(uuid, uuid);

-- 2. Slots that can still be assigned. A batch must start at least 2 days from now (Philippine time),
--    so applicants have time to prepare. Change the interval below in BOTH functions to adjust.
create or replace function exam_slots_open(p_campus text)
returns table (id uuid, campus text, venue text, room text, slot_date date, start_time time,
               end_time time, capacity int, seats_left int)
language sql stable security definer set search_path = public as
$$
  select s.id, s.campus, s.venue, s.room, s.slot_date, s.start_time, s.end_time, s.capacity,
         greatest(s.capacity - (select count(*) from exam_bookings b where b.slot_id = s.id and b.status = 'reserved'), 0)::int
  from exam_slots s
  where s.is_open
    and s.campus = p_campus
    and (s.slot_date + s.start_time) > (now() at time zone 'Asia/Manila') + interval '2 days'
  order by s.slot_date, s.start_time
$$;

-- 3. Assign the earliest open batch. Rows are locked in order, so two applicants never get the last seat.
--    Calling it again for an enrollment that already has a booking returns that booking.
create or replace function book_next_exam_slot(p_enrollment uuid)
returns uuid
language plpgsql security definer set search_path = public as
$$
declare
  e enrollments%rowtype;
  s exam_slots%rowtype;
  taken int;
  bid uuid;
begin
  select * into e from enrollments where id = p_enrollment and user_id = auth.uid();
  if not found then raise exception 'not_found'; end if;
  if e.type = 'continuing' then raise exception 'not_applicable'; end if;
  if e.campus is null then raise exception 'no_campus'; end if;

  select id into bid from exam_bookings where enrollment_id = p_enrollment and status = 'reserved';
  if bid is not null then return bid; end if;

  for s in
    select * from exam_slots
    where is_open
      and campus = e.campus
      and (slot_date + start_time) > (now() at time zone 'Asia/Manila') + interval '2 days'
    order by slot_date, start_time
    for update
  loop
    select count(*) into taken from exam_bookings where slot_id = s.id and status = 'reserved';
    if taken < s.capacity then
      insert into exam_bookings (user_id, enrollment_id, slot_id)
      values (auth.uid(), p_enrollment, s.id) returning id into bid;
      perform set_config('app.allow_stage', '1', true);
      update enrollments set stage = 'reserved' where id = p_enrollment;
      return bid;
    end if;
  end loop;

  raise exception 'no_slots';
end
$$;

revoke all on function exam_slots_open(text) from public, anon;
revoke all on function book_next_exam_slot(uuid) from public, anon;
grant execute on function exam_slots_open(text) to authenticated;
grant execute on function book_next_exam_slot(uuid) to authenticated;

-- 4. Staff helper: choose the testing period for a campus and generate all the batches in one call.
--    Only usable from the SQL editor / dashboard (not by students).
--    p_times  = start time of each batch;  p_batch_minutes = length of each batch
--    p_days   = days of the week to test (1 = Monday ... 7 = Sunday)
create or replace function generate_exam_slots(
  p_campus text, p_venue text, p_from date, p_to date, p_capacity int,
  p_times time[] default array['08:00','10:30','13:30']::time[],
  p_batch_minutes int default 120,
  p_days int[] default array[1,2,3,4,5,6]
) returns int
language plpgsql set search_path = public as
$$
declare n int;
begin
  insert into exam_slots (campus, venue, slot_date, start_time, end_time, capacity)
  select p_campus, p_venue, d::date, t, t + make_interval(mins => p_batch_minutes), p_capacity
  from generate_series(p_from, p_to, interval '1 day') d
  cross join unnest(p_times) as t
  where extract(isodow from d)::int = any (p_days)
  on conflict do nothing;
  get diagnostics n = row_count;
  return n;
end
$$;
revoke all on function generate_exam_slots(text, text, date, date, int, time[], int, int[]) from public, anon, authenticated;

-- 5. Example: open the testing period for all four campuses (edit venues, dates and capacity first)
--
-- select generate_exam_slots('Talisay (Main) Campus', 'Function Hall, ETG Building', '2027-02-03', '2027-03-15', 150);
-- select generate_exam_slots('Alijis Campus',         'Library AVR',                 '2027-02-03', '2027-03-15', 100);
-- select generate_exam_slots('Binalbagan Campus',     'Library AVR',                 '2027-02-03', '2027-03-15', 80);
-- select generate_exam_slots('Fortune Towne Campus',  'Main Testing Room',           '2027-02-03', '2027-03-15', 80);
--
-- Close a day (holiday / typhoon):  update exam_slots set is_open = false where campus = '...' and slot_date = '...';
