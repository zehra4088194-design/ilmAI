-- Emergency rollback fails closed for students instead of restoring cyclic policies.
BEGIN;
DROP POLICY IF EXISTS "enrolled student reads class" ON public.teacher_classes;
CREATE POLICY "enrolled student reads class" ON public.teacher_classes FOR SELECT TO authenticated USING (teacher_id=auth.uid());
DROP POLICY IF EXISTS "student reads own enrollment" ON public.class_enrollments;
CREATE POLICY "student reads own enrollment" ON public.class_enrollments FOR SELECT TO authenticated USING (student_id=auth.uid());
DROP FUNCTION IF EXISTS ilmai_private.owns_teacher_class(uuid);
DROP FUNCTION IF EXISTS ilmai_private.enrolled_in_teacher_class(uuid);
COMMIT;
