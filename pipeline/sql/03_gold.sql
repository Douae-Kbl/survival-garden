-- Gold 1: one row per patient, with the features the survival model uses.
create or replace table gold_features as
select
    patient_id,
    age / 10.0                                as age_decades,
    postmenopausal::integer                   as postmenopausal,
    tumour_mm / 10.0                          as tumour_cm,
    (grade = 2)::integer                      as grade_2,
    (grade = 3)::integer                      as grade_3,
    ln(1 + nodes)                             as log_nodes,
    ln(1 + progesterone_receptor)             as log_progesterone,
    ln(1 + oestrogen_receptor)                as log_oestrogen,
    hormone_therapy::integer                  as hormone_therapy,
    months,
    had_event
from silver_patients;

-- Gold 2: the Kaplan-Meier curve for each way of splitting the patients,
-- written in plain SQL with window functions.
create or replace table gold_km as
with groups as (
    select 'all' as split, 'All patients' as grp, days, had_event from silver_patients
    union all
    select 'therapy', case when hormone_therapy then 'Hormone therapy' else 'No hormone therapy' end, days, had_event
    from silver_patients
    union all
    select 'grade', 'Grade ' || grade, days, had_event from silver_patients
    union all
    select 'nodes', case when nodes <= 3 then '1 to 3 nodes' when nodes <= 9 then '4 to 9 nodes' else '10 or more nodes' end,
           days, had_event
    from silver_patients
),
per_day as (
    select split, grp, days,
           count(*)                            as leaving,
           count(*) filter (where had_event)   as events
    from groups group by all
),
at_risk as (
    -- still at risk on a day = everyone whose follow-up lasts at least that long
    select *, sum(leaving) over (partition by split, grp order by days desc) as at_risk
    from per_day
)
select
    split, grp, days, round(days / 30.4375, 2)::double as months,
    at_risk::integer as at_risk, events::integer as events,
    -- product of (1 - events / at_risk) over time; the last factor can be 0
    case when min(1 - events / at_risk) over w <= 0 then 0
         else exp(sum(ln(greatest(1 - events / at_risk, 1e-300))) over w) end as survival
from at_risk
window w as (partition by split, grp order by days);
