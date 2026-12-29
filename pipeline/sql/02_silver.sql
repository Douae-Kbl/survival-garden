-- Silver: typed columns with names a person can read.
create or replace table silver_patients as
select
    patient_id::integer                       as patient_id,
    age::integer                              as age,
    menostat = 'Post'                         as postmenopausal,
    tsize::integer                            as tumour_mm,
    case tgrade when 'I' then 1 when 'II' then 2 when 'III' then 3 end as grade,
    pnodes::integer                           as nodes,
    progrec::integer                          as progesterone_receptor,
    estrec::integer                           as oestrogen_receptor,
    horTh = 'yes'                             as hormone_therapy,
    "time"::integer                           as days,
    round("time"::integer / 30.4375, 2)::double as months,
    -- 1 = the cancer came back or the patient died, 0 = left the study before that
    cens::integer = 1                         as had_event
from bronze_patients;
