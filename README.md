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

## Admission test booking (first-year / transferee)
Flow: campus and program, info, photo, pick an exam slot, confirm, receipt (date, time, venue, room, QR, what to bring).
After the exam, staff move the applicant forward; only `qualified` applicants unlock the Registrar/Guidance/Medical uploads.

Staff, in the Supabase table editor:
1. `exam_slots`: add batches (campus must match exactly: `Talisay (Main) Campus`, `Alijis Campus`, `Binalbagan Campus`,
   `Fortune Towne Campus`). One venue can have many batches; set `capacity` per batch. Close a batch with `is_open = false`.
2. `exam_bookings.room` (per applicant) or `exam_slots.room` (whole batch): the room shows on the applicant's receipt.
3. `enrollments.stage`: `exam_taken` -> `screening` -> `qualified` (or `not_qualified`).

## Notes
- Progress saves after every step, so users can leave and resume.
- Uploads go to the private `requirements` bucket under the user's own folder.
- All tables use Row Level Security: users only see their own data.
- Registrar/OSA/clinic/cashier verification is not automated yet. Staff change `documents.status` and
  `enrollments.status` in the Supabase table editor until a staff portal exists.
