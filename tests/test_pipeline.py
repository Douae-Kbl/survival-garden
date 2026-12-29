import duckdb
import pytest
from lifelines import KaplanMeierFitter

from pipeline.checks import run_checks
from pipeline.ingest import RAW
from pipeline.run import build_tables


@pytest.fixture()
def con():
    c = duckdb.connect()
    build_tables(c, RAW)
    return c


def test_row_count_and_checks(con):
    assert con.execute("select count(*) from silver_patients").fetchone()[0] == 686
    run_checks(con)


def test_checks_catch_bad_data(con):
    con.execute("update silver_patients set age = 999 where patient_id = 1")
    with pytest.raises(ValueError, match="physically possible"):
        run_checks(con)


def test_checks_catch_missing_values(con):
    con.execute("update silver_patients set grade = null where patient_id = 5")
    with pytest.raises(ValueError, match="missing"):
        run_checks(con)


def test_sql_kaplan_meier_matches_lifelines(con):
    """The SQL version must agree with a trusted library, for every group."""
    checks = {
        ("all", "All patients"): "true",
        ("therapy", "Hormone therapy"): "hormone_therapy",
        ("grade", "Grade 3"): "grade = 3",
        ("nodes", "10 or more nodes"): "nodes >= 10",
    }
    for (split, grp), where in checks.items():
        p = con.execute(f"select days, had_event from silver_patients where {where}").df()
        km = KaplanMeierFitter().fit(p.days, p.had_event)
        ours = con.execute(
            "select days, survival from gold_km where split = ? and grp = ? order by days", [split, grp]).df()
        assert len(ours)
        for d, s in ours.itertuples(index=False):
            assert s == pytest.approx(km.predict(d), abs=1e-9)
