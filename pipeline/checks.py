"""Data quality checks. Each query must return zero rows; any row is a problem."""

CHECKS = {
    "bronze and silver have the same number of rows": """
        select 1 where (select count(*) from bronze_patients) <> (select count(*) from silver_patients)""",
    "patient ids are unique": """
        select patient_id from silver_patients group by 1 having count(*) > 1""",
    "no missing values after cleaning": """
        select patient_id from silver_patients
        where age is null or postmenopausal is null or tumour_mm is null or grade is null
           or nodes is null or progesterone_receptor is null or oestrogen_receptor is null
           or hormone_therapy is null or days is null or had_event is null""",
    "categories are ones we know": """
        select patient_id from bronze_patients
        where menostat not in ('Pre', 'Post') or tgrade not in ('I', 'II', 'III')
           or horTh not in ('yes', 'no') or cens not in ('0', '1')""",
    "values are physically possible": """
        select patient_id from silver_patients
        where age not between 18 and 110 or tumour_mm not between 1 and 300
           or nodes < 1 or progesterone_receptor < 0 or oestrogen_receptor < 0 or days <= 0""",
    "survival never goes up and stays between 0 and 1": """
        select * from (
            select survival, lag(survival, 1, 1.0) over (partition by split, grp order by days) as before
            from gold_km)
        where survival > before + 1e-12 or survival not between 0 and 1""",
}


def run_checks(con):
    failed = {}
    for name, query in CHECKS.items():
        bad = len(con.execute(query).fetchall())
        print(f"  {'ok  ' if not bad else 'FAIL'} {name}")
        if bad:
            failed[name] = bad
    if failed:
        raise ValueError(f"data quality checks failed: {failed}")
