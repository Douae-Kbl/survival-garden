-- Bronze: the raw file as it arrived, every column as text, plus a row number.
-- Nothing is fixed here, so we can always trace a value back to the source.
create or replace table bronze_patients as
select row_number() over () as patient_id, *
from read_csv(getvariable('raw_path'), header = true, all_varchar = true);
