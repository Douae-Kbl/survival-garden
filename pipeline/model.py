"""Survival models: a Cox model for the web page, checked against a random survival forest."""
import warnings

import numpy as np
import pandas as pd
from lifelines import CoxPHFitter
from sklearn.model_selection import StratifiedKFold
from sksurv.ensemble import RandomSurvivalForest
from sksurv.metrics import concordance_index_censored, integrated_brier_score
from sksurv.util import Surv

# Remove or add a column here (and in sql/03_gold.sql) to change the model.
FEATURES = [
    "age_decades", "postmenopausal", "tumour_cm", "grade_2", "grade_3",
    "log_nodes", "log_progesterone", "log_oestrogen", "hormone_therapy",
]
# A small ridge penalty keeps correlated features from pulling against each other.
PENALTY = 0.01


def fit_cox(df, features=FEATURES):
    cox = CoxPHFitter(penalizer=PENALTY)
    return cox.fit(df[features + ["months", "had_event"]], "months", "had_event")


def survival_at(model, X, times):
    if isinstance(model, CoxPHFitter):
        return model.predict_survival_function(X, times=times).T.to_numpy()
    return np.vstack([f(times) for f in model.predict_survival_function(X.to_numpy())])


def cross_validate(df, repeats=5, folds=5):
    """Repeated k-fold. Every score comes from patients the model has not seen.

    c_index: how often the model ranks two patients in the right order (0.5 = coin flip).
    brier:   mean squared error of the predicted probabilities up to 5 years (lower is better).
    """
    times = np.arange(6, 61, 3.0)
    rows = []
    for rep in range(repeats):
        split = StratifiedKFold(folds, shuffle=True, random_state=rep).split(df, df.had_event)
        for tr_idx, te_idx in split:
            train, test = df.iloc[tr_idx], df.iloc[te_idx]
            y_train = Surv.from_arrays(train.had_event, train.months)
            y_test = Surv.from_arrays(test.had_event, test.months)
            forest = RandomSurvivalForest(
                n_estimators=200, min_samples_leaf=15, n_jobs=-1, random_state=rep
            ).fit(train[FEATURES].to_numpy(), y_train)
            models = {
                "Lymph nodes only": (fit_cox(train, ["log_nodes"]), ["log_nodes"]),
                "Cox model": (fit_cox(train), FEATURES),
                "Random survival forest": (forest, FEATURES),
            }
            for name, (model, cols) in models.items():
                X = test[cols]
                risk = (model.predict_partial_hazard(X).to_numpy()
                        if isinstance(model, CoxPHFitter) else model.predict(X.to_numpy()))
                c = concordance_index_censored(test.had_event, test.months, risk)[0]
                with warnings.catch_warnings():
                    warnings.simplefilter("ignore")
                    brier = integrated_brier_score(y_train, y_test, survival_at(model, X, times), times)
                rows.append({"model": name, "c_index": c, "brier": brier})
    scores = pd.DataFrame(rows)
    return scores.groupby("model", sort=False).agg(["mean", "std"])


def calibration(df, month=36, groups=4):
    """Out-of-fold: predicted vs observed chance of being recurrence-free at `month`."""
    from lifelines import KaplanMeierFitter

    predicted = np.empty(len(df))
    for tr, te in StratifiedKFold(5, shuffle=True, random_state=0).split(df, df.had_event):
        predicted[te] = survival_at(fit_cox(df.iloc[tr]), df.iloc[te][FEATURES], [month])[:, 0]
    out = []
    bins = pd.qcut(predicted, groups, labels=False)
    for b in range(groups):
        g = df[bins == b]
        km = KaplanMeierFitter().fit(g.months, g.had_event)
        out.append({"predicted": float(predicted[bins == b].mean()),
                    "observed": float(km.predict(month)), "patients": int(len(g))})
    return out
