begin;

-- Keep plan copy aligned with capabilities that have a complete user-facing
-- implementation. Exercise access rows are intentionally not touched here;
-- admin Free/Premium choices remain the source of truth.
update public.plans
set
  description = case code
    when 'free' then
      'Workout logging, selected exercises, and current-week muscle stimulus.'
    when 'premium' then
      'All active exercises, complete history, and measured progress trends.'
    else description
  end,
  updated_at = now()
where code in ('free', 'premium');

with capability_state(plan_code, feature_key, is_enabled, limit_value, metadata) as (
  values
    (
      'premium',
      'weekly_comparisons',
      true,
      null::integer,
      '{"availability":"live","method":"week_to_date_same_elapsed_time"}'::jsonb
    ),
    (
      'premium',
      'monthly_comparisons',
      true,
      null::integer,
      '{"availability":"live","method":"month_to_date_same_elapsed_time"}'::jsonb
    ),
    (
      'premium',
      'advanced_charts',
      true,
      null::integer,
      '{"availability":"live","windows_weeks":[4,8,12],"current_partial_period_labeled":true}'::jsonb
    ),
    (
      'premium',
      'progress_tracking',
      true,
      null::integer,
      '{"availability":"live","metrics":["working_sets","weighted_volume","recorded_load_prs"]}'::jsonb
    ),
    (
      'premium',
      'muscle_balance',
      true,
      null::integer,
      '{"availability":"live","meaning":"stimulus_target_coverage_not_anatomical_diagnosis"}'::jsonb
    ),
    (
      'free',
      'multiple_programs',
      false,
      null::integer,
      '{"availability":"roadmap"}'::jsonb
    ),
    (
      'premium',
      'multiple_programs',
      false,
      null::integer,
      '{"availability":"roadmap"}'::jsonb
    ),
    (
      'free',
      'max_active_programs',
      false,
      null::integer,
      '{"availability":"roadmap"}'::jsonb
    ),
    (
      'premium',
      'max_active_programs',
      false,
      null::integer,
      '{"availability":"roadmap"}'::jsonb
    ),
    (
      'free',
      'ai_recommendations',
      false,
      null::integer,
      '{"availability":"roadmap"}'::jsonb
    ),
    (
      'premium',
      'ai_recommendations',
      false,
      null::integer,
      '{"availability":"roadmap"}'::jsonb
    ),
    (
      'free',
      'data_export',
      false,
      null::integer,
      '{"availability":"roadmap"}'::jsonb
    ),
    (
      'premium',
      'data_export',
      false,
      null::integer,
      '{"availability":"roadmap"}'::jsonb
    )
)
update public.plan_entitlements entitlements
set
  is_enabled = state.is_enabled,
  limit_value = state.limit_value,
  metadata = state.metadata,
  updated_at = now()
from capability_state state
join public.plans plans on plans.code = state.plan_code
where entitlements.plan_id = plans.id
  and entitlements.feature_key = state.feature_key;

commit;
