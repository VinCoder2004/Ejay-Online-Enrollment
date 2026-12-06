# CHMSU Online Enrollment (HTML + CSS + JS + Supabase)

No build step. Serve the folder with any static server (`npx serve .`, VS Code Live Server, Netlify, Vercel).
Opening index.html via file:// will not work because it uses ES modules.

## Setup
1. Create a Supabase project.
2. SQL Editor: paste and run `supabase/schema.sql`.
3. Authentication > Providers: enable **Anonymous sign-ins** (used by the freshman flow).
4. Put your Project URL and anon key in `js/config.js`.
5. Add a student: Authentication > Users > Add user (email + password), then insert a matching row in `profiles`
   (id = that user's UUID, student_no, full_name, email, campus, program, year_level).

## Updating an existing project
If you ran an older schema.sql, also run `supabase/migration-002.sql` once (adds the `type` column).

Then run `supabase/migration-003-exam-booking.sql` once (adds exam slots, bookings, the applicant `stage`, and
protection so students cannot change their own stage/status through the API). It is safe to re-run.

Then run `supabase/migration-004-auto-assign.sql` once (exam schedules are assigned automatically), then
`supabase/migration-005-enrollment-day.sql` once (enrollment-day schedules for qualified applicants and continuing students).

## Admission test scheduling (first-year / transferee)
Flow: campus and program, info, photo, confirm. The system assigns the earliest open batch at the applicant's campus
(first come, first served, starting at least 2 days ahead) and shows a receipt (date, time, venue, room, QR, what to bring).
After the exam, staff move the applicant forward; only `qualified` applicants unlock the Registrar/Guidance/Medical uploads.

Staff, in the Supabase SQL editor / table editor:
1. Choose the testing period per campus (campus names must match exactly: `Talisay (Main) Campus`, `Alijis Campus`,
   `Binalbagan Campus`, `Fortune Towne Campus`):
   `select generate_exam_slots('Alijis Campus', 'Library AVR', '2027-02-03', '2027-03-15', 100);`
   Optional arguments: batch start times, batch length, days of the week. Close a day with `exam_slots.is_open = false`.
2. `exam_bookings.room` (per applicant) or `exam_slots.room` (whole batch): shown on the applicant's receipt.
3. Enrollment days: same `generate_exam_slots(...)` with `p_kind => 'enrollment'` (examples at the bottom of migration 005).
   After an applicant submits their requirements they get the earliest open enrollment day (1+ day ahead) automatically.
4. `enrollments.stage`: `exam_taken` -> `screening` -> `qualified` (or `not_qualified`).

## Notes
- Progress saves after every step, so users can leave and resume.
- Uploads go to the private `requirements` bucket under the user's own folder.
- All tables use Row Level Security: users only see their own data.
- Registrar/OSA/clinic/cashier verification is not automated yet. Staff change `documents.status` and
  `enrollments.status` in the Supabase table editor until a staff portal exists.
