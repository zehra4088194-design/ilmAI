-- Smart-only chapter roots need not have a legacy chapters row.
ALTER TABLE public.teacher_generated_tests ALTER COLUMN chapter_id DROP NOT NULL;
DO $$ BEGIN
 IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.teacher_generated_tests'::regclass AND conname='teacher_generated_tests_chapter_scope_check') THEN
  ALTER TABLE public.teacher_generated_tests ADD CONSTRAINT teacher_generated_tests_chapter_scope_check CHECK (
    chapter_id IS NOT NULL OR COALESCE(
      jsonb_typeof(paper_snapshot->'syllabusBookId')='string'
      AND jsonb_typeof(paper_snapshot->'syllabusChapterIds')='array'
      AND CASE WHEN jsonb_typeof(paper_snapshot->'syllabusChapterIds')='array' THEN jsonb_array_length(paper_snapshot->'syllabusChapterIds')>0 ELSE false END,
      false
    )
  );
 END IF;
END $$;
