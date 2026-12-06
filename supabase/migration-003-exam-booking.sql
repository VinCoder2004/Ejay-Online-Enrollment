-- Migration 003: admission test slot booking for first-year / transferee applicants
-- Safe to run more than once. Run in Supabase Dashboard > SQL Editor.

-- 1. Applicant stage (tracks where a first-timer is: reserved -> exam -> screening -> qualified)
alter table enrollments add column if not exists stage text not null default 'applying'
  check (stage in ('applying','reserved','exam_taken','screening','qualified','not_qualified'));

-- Old first-timer enrollments that were already submitted skip the exam phase
update enrollments set stage = 'qualified'
where type in ('freshman','transferee') and status in ('submitted','approved') and stage = 'applying';

-- 2. Exam slots (one row = one batch at one venue, created by the Registrar / admissions office)
create table if not exists exam_slots (
  id uuid primary key default gen_random_uuid(),
  campus text not null,                 -- must match the app's campus names exactly (see example below)
  venue text not null,                  -- e.g. 'Function Hall, 3rd Floor, ETG Building'
  room text,                            -- optional default room for the whole batch
  slot_date date not null,
  start_time time not null,
  end_time time not null,
  capacity int not null check (capacity > 0),
  is_open boolean not null default true,
  created_at timestamptz default now(),
  unique (campus, venue, slot_date, start_time)
);

-- 3. Bookings (one active booking per enrollment). Students cannot insert here directly:
--    only book_exam_slot() below can, so capacity is always enforced.
create table if not exists exam_bookings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  enrollment_id uuid not null references enrollments on delete cascade,
  slot_id uuid not null references exam_slots,
  room text,                            -- staff can set a room per applicant; overrides exam_slots.room
  status text not null default 'reserved' check (status in ('reserved','cancelled')),
  created_at timestamptz default now()
);
create unique index if not exists one_active_booking on exam_bookings (enrollment_id) where status = 'reserved';
create index if not exists exam_bookings_slot on exam_bookings (slot_id) where status = 'reserved';

alter table exam_slots enable row level security;
alter table exam_bookings enable row level security;

drop policy if exists "read slots" on exam_slots;
create policy "read slots" on exam_slots for select to authenticated using (true);
drop policy if exists "own bookings" on exam_bookings;
create policy "own bookings" on exam_bookings for select using (user_id = auth.uid());

-- 4. Open slots with seats left (counts bookings of everyone, which students cannot read directly)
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
    and (s.slot_date + s.start_time) > (now() at time zone 'Asia/Manila')
  order by s.slot_date, s.start_time
$$;

-- 5. Book a slot. Locks the slot row so two people cannot take the last seat.
--    Calling it again for an enrollment that already has a booking returns that booking.
create or replace function book_exam_slot(p_enrollment uuid, p_slot uuid)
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

  select id into bid from exam_bookings where enrollment_id = p_enrollment and status = 'reserved';
  if bid is not null then return bid; end if;

  select * into s from exam_slots where id = p_slot for update;
  if not found or not s.is_open
     or (s.slot_date + s.start_time) <= (now() at time zone 'Asia/Manila')
     or s.campus is distinct from e.campus then
    raise exception 'slot_unavailable';
  end if;

  select count(*) into taken from exam_bookings where slot_id = s.id and status = 'reserved';
  if taken >= s.capacity then raise exception 'slot_full'; end if;

  insert into exam_bookings (user_id, enrollment_id, slot_id) values (auth.uid(), p_enrollment, p_slot)
  returning id into bid;

  perform set_config('app.allow_stage', '1', true);   -- lets the guard trigger below allow this one change
  update enrollments set stage = 'reserved' where id = p_enrollment;
  return bid;
end
$$;

revoke all on function exam_slots_open(text) from public, anon;
revoke all on function book_exam_slot(uuid, uuid) from public, anon;
grant execute on function exam_slots_open(text) to authenticated;
grant execute on function book_exam_slot(uuid, uuid) to authenticated;

-- 6. Guards. The existing "own enrollments" / "own documents" policies let a student edit any column
--    of their own rows through the API, including stage, status and document status. These triggers stop
--    that. Changes made in the Supabase dashboard / SQL editor are not affected (no logged-in student).
create or replace function guard_enrollment() returns trigger
language plpgsql as
$$
begin
  if auth.uid() is null then return new; end if;
  if tg_op = 'INSERT' then
    new.stage := 'applying';
    new.status := 'draft';
    return new;
  end if;
  if new.stage is distinct from old.stage and coalesce(current_setting('app.allow_stage', true), '') <> '1' then
    raise exception 'stage can only be changed by the system or staff';
  end if;
  if new.status is distinct from old.status
     and (new.status not in ('draft','submitted') or old.status in ('approved','rejected')) then
    raise exception 'status can only be changed by staff';
  end if;
  return new;
end
$$;
drop trigger if exists guard_enrollment_trg on enrollments;
create trigger guard_enrollment_trg before insert or update on enrollments
  for each row execute function guard_enrollment();

create or replace function guard_document() returns trigger
language plpgsql as
$$
begin
  if auth.uid() is null then return new; end if;
  if tg_op = 'INSERT' then
    new.status := 'pending';
  elsif new.status is distinct from old.status and new.status <> 'pending' then
    raise exception 'document status can only be changed by staff';
  end if;
  return new;
end
$$;
drop trigger if exists guard_document_trg on documents;
create trigger guard_document_trg before insert or update on documents
  for each row execute function guard_document();

-- 7. Example slots (edit and uncomment). Campus names must match exactly:
--    'Talisay (Main) Campus', 'Alijis Campus', 'Binalbagan Campus', 'Fortune Towne Campus'
--
-- insert into exam_slots (campus, venue, slot_date, start_time, end_time, capacity) values
--   ('Alijis Campus', 'Library AVR', '2027-02-03', '08:00', '10:00', 100),
--   ('Alijis Campus', 'Library AVR', '2027-02-03', '10:30', '12:30', 100),
--   ('Alijis Campus', 'Library AVR', '2027-02-03', '13:30', '15:30', 100);
--
-- Staff workflow (Table editor):
--   exam_bookings.room        -> set a room per applicant (or exam_slots.room for the whole batch)
--   enrollments.stage         -> exam_taken -> screening -> qualified (or not_qualified)
--   documents.status          -> verified / rejected
