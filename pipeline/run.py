"""Run the whole pipeline: python -m pipeline.run"""
from pathlib import Path

import duckdb

from .checks import run_checks
from .export import export
from .ingest import ingest
from .model import calibration, cross_validate, fit_cox

SQL = Path(__file__).parent / "sql"
DB = Path(__file__).parent.parent / "data" / "garden.duckdb"


def build_tables(con, raw_path):
    con.execute("set variable raw_path = $p", {"p": str(raw_path)})
    for f in sorted(SQL.glob("*.sql")):
        con.execute(f.read_text())


def main():
    con = duckdb.connect(str(DB))
    print("1. tables")
    build_tables(con, ingest())
    print("2. quality checks")
    run_checks(con)
    print("3. model")
    features = con.execute("select * from gold_features order by patient_id").df()
    cox = fit_cox(features)
    print(cox.summary[["exp(coef)", "exp(coef) lower 95%", "exp(coef) upper 95%", "p"]].round(3).to_string())
    scores = cross_validate(features)
    print(scores.round(3).to_string())
    calib = calibration(features)
    for c in calib:
        print(f"  predicted {c['predicted']:.2f}  observed {c['observed']:.2f}  ({c['patients']} patients)")
    print("4. export")
    print("  wrote", export(con, features, cox, scores, calib))


if __name__ == "__main__":
    main()
