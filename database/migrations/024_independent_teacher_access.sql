-- No content or account data is changed. Keep private schema unexposed.
BEGIN;
CREATE SCHEMA IF NOT EXISTS ilmai_private;
REVOKE ALL ON SCHEMA ilmai_private FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA ilmai_private TO authenticated;
CREATE OR REPLACE FUNCTION ilmai_private.owns_teacher_class(class_uuid uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
 SELECT auth.uid() IS NOT NULL AND EXISTS (SELECT 1 FROM public.teacher_classes WHERE id=class_uuid AND teacher_id=auth.uid());
$$;
CREATE OR REPLACE FUNCTION ilmai_private.enrolled_in_teacher_class(class_uuid uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
 SELECT auth.uid() IS NOT NULL AND EXISTS (SELECT 1 FROM public.class_enrollments WHERE class_id=class_uuid AND student_id=auth.uid());
$$;
REVOKE ALL ON FUNCTION ilmai_private.owns_teacher_class(uuid), ilmai_private.enrolled_in_teacher_class(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION ilmai_private.owns_teacher_class(uuid), ilmai_private.enrolled_in_teacher_class(uuid) TO authenticated;
DROP POLICY IF EXISTS "enrolled student reads class" ON public.teacher_classes;
CREATE POLICY "enrolled student reads class" ON public.teacher_classes FOR SELECT TO authenticated USING (ilmai_private.enrolled_in_teacher_class(id) OR teacher_id=auth.uid());
DROP POLICY IF EXISTS "student reads own enrollment" ON public.class_enrollments;
CREATE POLICY "student reads own enrollment" ON public.class_enrollments FOR SELECT TO authenticated USING (student_id=auth.uid() OR ilmai_private.owns_teacher_class(class_id));
COMMIT;
