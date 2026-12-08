-- Fourth independently selected question category; existing rows are unchanged.
ALTER TABLE public.smart_syllabus_questions DROP CONSTRAINT IF EXISTS smart_syllabus_questions_question_type_check;
ALTER TABLE public.smart_syllabus_questions ADD CONSTRAINT smart_syllabus_questions_question_type_check CHECK (question_type IN ('mcq','short','long','numerical'));
