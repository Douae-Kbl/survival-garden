"""Write everything the web page needs into one JavaScript file.

It is a .js file and not .json so that index.html also works when you just
double-click it: browsers do not let local pages load local JSON.
"""
import json
from pathlib import Path

import numpy as np

from .model import FEATURES, survival_at

OUT = Path(__file__).parent.parent / "site" / "data" / "garden-data.js"


def export(con, features, cox, scores, calib, out=OUT):
    patients = con.execute("select * from silver_patients order by patient_id").df()
    km = con.execute("select * from gold_km order by split, grp, days").df()

    curves = {}
    for (split, grp), g in km.groupby(["split", "grp"], sort=True):
        curves.setdefault(split, {})[grp] = {
            "months": g.months.round(2).tolist(),
            "survival": g.survival.round(5).tolist(),
            "atRisk": g.at_risk.tolist(),
        }

    months = np.arange(0, 73)
    baseline = cox.predict_survival_function(
        features[FEATURES].mean().to_frame().T, times=months).iloc[:, 0]
    summary = cox.summary
    model = {
        "months": months.tolist(),
        "baseline": [round(float(v), 7) for v in baseline],
        "features": [{
            "name": f,
            "beta": round(float(cox.params_[f]), 7),
            "mean": round(float(features[f].mean()), 7),
            "hazardRatio": round(float(summary.loc[f, "exp(coef)"]), 3),
            "low": round(float(summary.loc[f, "exp(coef) lower 95%"]), 3),
            "high": round(float(summary.loc[f, "exp(coef) upper 95%"]), 3),
        } for f in FEATURES],
        "scores": [{
            "model": name,
            "cIndex": round(float(r[("c_index", "mean")]), 3),
            "cIndexSd": round(float(r[("c_index", "std")]), 3),
            "brier": round(float(r[("brier", "mean")]), 3),
        } for name, r in scores.iterrows()],
        "calibration": calib,
        # used by the JavaScript tests to prove the page gives the same answers as Python
        "examples": [{
            "patientId": int(features.patient_id.iloc[i]),
            "at36": round(float(survival_at(cox, features[FEATURES].iloc[[i]], [36])[0, 0]), 5),
        } for i in range(0, len(features), 70)],
    }
    data = {
        "patients": [{
            "id": int(p.patient_id), "age": int(p.age), "post": bool(p.postmenopausal),
            "size": int(p.tumour_mm), "grade": int(p.grade), "nodes": int(p.nodes),
            "pr": int(p.progesterone_receptor), "er": int(p.oestrogen_receptor),
            "therapy": bool(p.hormone_therapy), "months": float(p.months), "event": bool(p.had_event),
        } for p in patients.itertuples()],
        "curves": curves,
        "model": model,
    }
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text("window.GARDEN_DATA = " + json.dumps(data, separators=(",", ":")) + ";\n")
    return out
