-- Repair live enrollment inserts (SQLSTATE 42883: upper(subscription_tier)).
-- Preserve admin-configured capacity, including explicit unlimited, and count
-- distinct students per teacher rather than duplicate class memberships.
-- This only replaces the existing capacity trigger function; no student rows.
CREATE OR REPLACE FUNCTION public.enforce_teacher_student_capacity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_teacher_id uuid;
  v_tier text;
  v_limit integer;
  v_count bigint;
  v_plan_key text;
  v_settings jsonb;
  v_limit_value jsonb;
BEGIN
  SELECT tc.teacher_id INTO v_teacher_id
  FROM public.teacher_classes tc WHERE tc.id=NEW.class_id;
  IF v_teacher_id IS NULL THEN
    RAISE EXCEPTION 'Teacher class not found';
  END IF;

  -- Serialize capacity checks for the same teacher, including concurrent
  -- enrollment in separate classes. This does not affect unrelated teachers.
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_teacher_id::text,0));

  -- subscription_tier is an enum, not text. Expired paid tiers use Free rules.
  SELECT CASE WHEN p.subscription_tier::text IN ('PRO','ELITE')
       AND (p.subscription_expires_at IS NULL OR p.subscription_expires_at>pg_catalog.now())
      THEN p.subscription_tier::text ELSE 'FREE' END
    INTO v_tier FROM public.profiles p WHERE p.id=v_teacher_id;
  v_tier:=COALESCE(v_tier,'FREE');
  v_plan_key:=CASE v_tier WHEN 'PRO' THEN 'paid' WHEN 'ELITE' THEN 'elite' ELSE 'free' END;
  v_limit:=CASE v_tier WHEN 'PRO' THEN 100 WHEN 'ELITE' THEN 500 ELSE 10 END;

  SELECT value INTO v_settings FROM public.platform_settings WHERE key='subscription_plans';
  v_limit_value:=v_settings #> ARRAY['teacherPlans',v_plan_key,'studentsMax'];
  IF v_limit_value='null'::jsonb OR v_limit_value='-1'::jsonb THEN
    -- The admin and TypeScript capacity service treat JSON null or -1 as unlimited.
    RETURN NEW;
  ELSIF v_limit_value IS NOT NULL THEN
    IF pg_catalog.jsonb_typeof(v_limit_value) IN ('number','string') THEN
      BEGIN
        IF (v_limit_value #>> '{}')::numeric>=0 THEN
          v_limit:=pg_catalog.floor((v_limit_value #>> '{}')::numeric)::integer;
        END IF;
      EXCEPTION WHEN others THEN
        v_limit:=CASE v_tier WHEN 'PRO' THEN 100 WHEN 'ELITE' THEN 500 ELSE 10 END;
      END;
    END IF;
  END IF;

  -- A student counted once across this teacher's classes may join another one.
  IF EXISTS (SELECT 1 FROM public.class_enrollments ce
      JOIN public.teacher_classes tc ON tc.id=ce.class_id
      WHERE tc.teacher_id=v_teacher_id AND ce.student_id=NEW.student_id) THEN
    RETURN NEW;
  END IF;

  SELECT count(DISTINCT ce.student_id) INTO v_count
  FROM public.class_enrollments ce JOIN public.teacher_classes tc ON tc.id=ce.class_id
  WHERE tc.teacher_id=v_teacher_id;
  IF v_count>=v_limit THEN
    RAISE EXCEPTION 'Teacher student capacity reached (% students). Upgrade or contact admin.',v_limit
      USING ERRCODE='check_violation';
  END IF;
  RETURN NEW;
END
$function$;

-- The function is a trigger, never a client API. Existing table trigger remains attached.
REVOKE EXECUTE ON FUNCTION public.enforce_teacher_student_capacity() FROM PUBLIC, anon, authenticated;
