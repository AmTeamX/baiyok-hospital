-- Keep one assessment per patient. Removing an assessment cascades to its answers.
with ranked as (
  select id, row_number() over (
    partition by patient_id order by measured_at desc, created_at desc, id desc
  ) as position
  from public.risk_assessments
)
delete from public.risk_assessments a
using ranked
where a.id = ranked.id and ranked.position > 1;

alter table public.risk_assessments
  add constraint risk_assessments_one_per_patient unique (patient_id);

create function public.replace_risk_assessment(
  p_patient_id uuid, p_assessment jsonb, p_baseline_perception text
) returns uuid
language plpgsql
set search_path = ''
as $$
declare
  assessment public.risk_assessments;
  new_id uuid;
begin
  -- Serialize replacements for the same patient, including the first assessment.
  perform 1 from public.patients where id = p_patient_id for update;
  if not found then
    raise exception 'patient_not_found';
  end if;

  assessment := jsonb_populate_record(null::public.risk_assessments, p_assessment);
  delete from public.risk_assessments where patient_id = p_patient_id;
  insert into public.risk_assessments (
    patient_id, age, sex, smoker, diabetes, sbp, assessment_mode, waist_cm,
    height_cm, total_cholesterol_mg_dl, score, model_version, model_status, consent
  ) values (
    p_patient_id, assessment.age, assessment.sex, assessment.smoker, assessment.diabetes,
    assessment.sbp, assessment.assessment_mode, assessment.waist_cm, assessment.height_cm,
    assessment.total_cholesterol_mg_dl, assessment.score, assessment.model_version,
    assessment.model_status, assessment.consent
  ) returning id into new_id;

  insert into public.risk_perceptions (assessment_id, baseline_perception)
  values (new_id, p_baseline_perception);
  return new_id;
end;
$$;

revoke all on function public.replace_risk_assessment(uuid, jsonb, text) from public, anon, authenticated;
grant execute on function public.replace_risk_assessment(uuid, jsonb, text) to service_role;
