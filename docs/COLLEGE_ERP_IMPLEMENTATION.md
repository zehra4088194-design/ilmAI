# College ERP Implementation

> **Status: implemented.** The core migration (`college_erp_core.sql`), access layer
> (`src/lib/college-erp/*`), server actions, queries, and `/college-admin/**` routes are live in the
> application. The legacy `colleges`/`college_admins` portal (`src/lib/college/*`, `/college`) still serves
> institutions provisioned under the old schema; `/college-admin` detects which schema a user belongs to and
> renders the matching navigation. See §6 for the compatibility exception. This document mirrors the
> structure of `docs/SCHOOL_ERP_IMPLEMENTATION.md` so the two stay comparable. See
> `docs/SCHOOL_COLLEGE_SEPARATION_TODO.md` for the original audit and open decisions.

## 1. Context — why a new schema instead of extending the existing one

A "college portal" already exists (`colleges`, `college_admins`, `college_departments`,
`college_lectures`, `college_resources`, `college_faculty`, `college_notices`, `college_discussions`,
`college_discussion_replies`, `college_placements`, `college_events`, `college_timetable_entries`,
`college_join_requests` — `supabase/migrations/20260710121300_college_portal_base_and_expansion.sql` +
`20260711130000_college_portal.sql`). It is intentionally left running as-is; nothing below removes it.

It does not cover the target design from the master prompt: no campuses, no membership/role model
(`college_admins` is a flat admin-assignment table, not a `member_role`-scoped membership table), no
academic-year concept, `semester`/`course_name` as free-text columns instead of real tables, and no
attendance/exam/fee tenant scoping at all. It also has a known schema-drift bug
(`college_admins.user_id` vs the app code's `college_admins.profile_id` — see the TODO doc §4) that Phase 1
did not attempt to fix, since it's a pre-existing bug independent of this split.

Per the master prompt's own instruction to extend rather than duplicate *only if the existing schema
already covers what's needed* — it doesn't — a new, parallel tenant schema was added instead, following
the same shape as the school ERP (`school_erp_core.sql`), with table names chosen to avoid colliding with
the legacy portal tables (e.g. `college_academic_departments` not `college_departments`).

## 2. Database Changes

Migration: `supabase/migrations/20260812090000_college_erp_core.sql`

The migration adds **30 tenant tables** — a table-for-table mirror of the school ERP's 29, plus one new
layer (`college_academic_departments`) since college's hierarchy needs a department level that school's
class/section hierarchy doesn't:

- Organizations, campuses, **academic departments**, memberships, academic years, semesters, sections, and
  course offerings.
- Enrollments, guardians, admissions, and private admission documents.
- Student/staff attendance and leave requests.
- Exams, exam schedules, marks, and report cards.
- Fee structures, invoices, payments.
- Timetable slots, assignments, lesson plans, calendar events, announcements, delivery queues, contact
  messages, and audit logs.

Hierarchy mapping vs. the school ERP (full table in `docs/SCHOOL_COLLEGE_SEPARATION_TODO.md` §4):

```
school:  organization → campus → academic_year → class            → section → subject_offering
college: organization → campus → department → academic_year → semester → section → course_offering
```

Key naming differences from a literal copy-paste (chosen to read correctly for a college domain, not just
find-and-replace "school"→"college"):

- `school_classes` → `college_semesters` (`grade_level` → `semester_number`, scoped to `department_id` +
  `academic_year_id`).
- `school_sections` → `college_sections` (`homeroom_teacher_id` → `advisor_id`, default capacity 40 → 60).
- `school_subject_offerings` → `college_course_offerings` (`subject_name` → `course_name` + new
  `course_code`, `weekly_periods integer` → `credit_hours numeric(4,1)`).
- `school_enrollments.admission_number` → `college_enrollments.registration_number`.
- `school_admissions.applying_for_class` → `college_admissions.applying_for_program`.
- `school_homework` → `college_assignments` (same shape, college-appropriate name).
- `school_organizations.organization_type` check (`school|academy|college`) →
  `college_organizations.organization_type` check (`college|university|institute`) — deliberately does
  **not** include `'school'`, closing the inverse of the smell noted in the TODO doc §2 where
  `school_organizations` currently allows `'college'` as a type.

Also mirrored 1:1 from the school ERP:

- 30 tenant-first operational indexes plus composite tenant-key `(id, organization_id)` indexes.
- Composite foreign keys that reject cross-college references (same technique as school: child rows FK
  against a composite `(id, organization_id)` unique index, so a UUID from another tenant can never be
  attached even if RLS were misconfigured).
- A single-main-campus and single-current-academic-year rule.
- `college_update_organization_profile` RPC (owner/admin-gated).
- Attendance, fee-invoice, and report-card notification triggers (insert into the existing
  `public.notifications` table, link to `/college` routes).
- Fee-payment reconciliation trigger (`college_apply_fee_payment`).
- Private `college-admissions` storage bucket (mirrors `school-admissions`: 5 MB/file,
  PDF/JPEG/PNG/WebP only, signed-URL access gated by `college_has_role(...)`).

## 3. RLS

29 of the 30 tables carry RLS (the 30th, `college_academic_departments`, was added as the new layer and
also has RLS enabled + policies — 30/30). Same security-definer helper pattern as school:

- `college_is_platform_admin()` — `profiles.role = 'admin'` bypass.
- `college_has_role(organization_id, roles[])` — membership + role + active-status check.
- `college_is_member(organization_id)` — any active role.
- `college_can_view_student(organization_id, student_id)` — self, guardian link, assigned
  teacher/advisor, or admin/admissions/accountant role.
- `college_teacher_can_manage_section/student(...)` — advisor or course-offering teacher, or admin.

Broad org-wide tables → visible to any member, mutable by `owner|admin`. Relationship-scoped tables
(attendance, marks, invoices) → `college_can_view_student(...)`. `college_memberships` itself has the same
owner-only mutation guard as `school_memberships` (admins cannot create/update/delete owner rows).

## 4. Application layer (implemented)

- `src/lib/college-erp/access.ts` — `CollegeRole` → `CollegePermission` matrix with membership overrides,
  module gating (`src/lib/college-erp/modules.ts`, fail-open when no plan row exists),
  `getCollegeContext`, `requireCollegeContext`, and active-organization cookie switching
  (`ilm_active_college`).
- `src/lib/college-erp/queries.ts` — read models for the dashboard, people, admissions, attendance
  (student + staff), exams, fees, academics, communication, reports, growth and portal data.
- `src/lib/college-erp/actions.ts` — server actions for every workflow, audited into `college_audit_logs`
  with tenant-scoped upserts. Staff attendance marking is implemented (`saveCollegeStaffAttendance`) and
  uses the same `college_staff_attendance` rows the ZKTeco biometric sync writes.
- `/college-admin/**` — admissions, people/import/ID cards, academics, attendance & leave, exams &
  results, fees (overview, collect, defaulters, families, ledger), communication, reports, growth,
  settings, requests and applications.
- The dashboard is backed entirely by real tenant-scoped queries: enrollment/staff counts, today's
  attendance breakdown, open fee balance, collections this month, a 7-day attendance trend, a 7-day
  collections chart, admissions queue, fee follow-ups, absences, announcements and calendar.

Still intentionally not ported: payroll and PTM (their school migrations were never mirrored for college —
see `docs/SCHOOL_COLLEGE_SEPARATION_TODO.md`). There is no college PTM/payroll navigation entry.

## 5. Legacy compatibility exception

The old college portal (`colleges`, `college_admins`, `college_lectures`, `college_resources`,
`college_join_requests`) is still used by institutions provisioned before the ERP schema and by `/college`
(the member-facing portal). Those data rows and the `src/lib/college/*` access layer are preserved.

`/college-admin` resolves a new `CollegeContext` first. If one exists, only the ERP navigation and pages
render. Otherwise it falls back to the legacy `getCollegeAdminContext` and renders the same
`AdminShell` with a reduced legacy navigation (dashboard, students, join requests, lectures, resources,
settings). The legacy-only routes (`/college-admin/students`, `/lectures`, `/resources`) now redirect
new-context users to the ERP equivalent (`/college-admin/people` or `/college-admin`) instead of rendering
an empty page. This is the single documented compatibility exception; there is one maintained
`/college-admin` shell with two data modes, not two competing admin UIs.

### 5.1 `20260710121300_college_portal_base_and_expansion.sql` was never applied

That file is a superseded draft, not a missing migration. It was written on 2026-07-10 and replaced the
next day by `20260711130000_college_portal.sql`, which re-creates the same five base tables with a
different column and policy design. Verified read-only against the connected project on 2026-10-31:

- live `college_admins` exposes `profile_id` and has no `user_id` column, so the applied file is
  `20260711130000`, not the draft;
- live `colleges` allows anonymous `select` (`"Colleges are viewable by everyone" … using (true)`), which
  only exists in `20260711130000`; the draft's `using (public.is_college_member(id))` policy is not in
  effect;
- the draft-only objects do not exist in production: `college_departments`, `college_faculty`,
  `college_notices`, `college_discussions`, `college_discussion_replies`, `college_placements`,
  `college_events`, `college_timetable_entries`, `profiles.college_department_id`, `is_college_admin()`,
  `is_college_member()`;
- no migration anywhere contains a `drop table` for them, and `src/app/college/**`, `src/lib/college/**`
  and `src/lib/college-erp/**` never query them, so this is an abandoned design rather than drift.

Do not apply this draft. Six of its eight tables duplicate ERP tables that are already live and correctly
tenant-scoped: `college_academic_departments`, `college_announcements`, `college_calendar_events`,
`college_timetable_slots`, plus staff modelled through `college_memberships` + `college_staff_attendance`.
Applying it would reintroduce the parallel-ERP problem §5 exists to prevent. The only two concepts with no
ERP equivalent are the student discussion forum and the placements cell; if those are wanted they should be
added as ERP-native tables (`organization_id`/`campus_id`/semester scoping, permission keys, RLS), not by
resurrecting the flat `college_id` model.

## 6. Migration instructions

1. Back up the target database and apply in staging first: `supabase db push` (or the project's normal
   migration-apply command) with `20260812090000_college_erp_core.sql` included.
2. Regenerate Supabase TypeScript types.
3. Verify RLS with two colleges and every role (owner/admin/admissions/teacher/staff/accountant/parent/
   student) before any production UI reads/writes the new tables — same staging checklist the school ERP
   doc used in its §15.
4. `/college-admin` already reads the new tables, but only for users that have a `college_memberships` row;
   everyone else still resolves through the legacy context described in §5. Applying this migration to an
   existing database is additive and safe, and it does not change the legacy portal until memberships are
   created for those institutions.

## 7. Verification (local)

- `npx tsc --noEmit -p tsconfig.school-erp.json --pretty false` — exit 0.
- `npx tsc --noEmit -p tsconfig.college-erp.json --pretty false` — exit 0.
- `npx vitest run tests/unit/school-erp.test.ts tests/unit/college-erp.test.ts` — 11/11 passed
  (`college-erp.test.ts` covers the public admission schema/file rules, RLS on all 30 tables, composite
  tenant FKs, the owner-escalation guard, and that `src/lib/college-erp/**` never imports the legacy
  `src/lib/college/*` layer).
- `next lint` over both admin trees — 0 errors.
- Connected Supabase project checked read-only on 2026-10-29: auth health 200; all 30 core college
  tables and the 8 ERP RPCs are present; every table referenced by `src/lib/{school,college}-erp` (77)
  resolves; latest migrations applied (`college_lecture_annotations.chapter_id`,
  `college_notification_deliveries` reminder columns, `college_leave_requests.notified_at`,
  `college_organization_plan_settings`). The anon key returns 0 rows from populated school tables, so
  RLS filtering is active. `college_*` tables are empty — a college still has to be provisioned from
  `/admin/colleges` (new-system section) before `/college-admin` has ERP data to show.
- Authenticated browser verification was not possible in this environment (no test credentials); route
  smoke tests confirm both admin panels redirect unauthenticated visitors to `/login`.
