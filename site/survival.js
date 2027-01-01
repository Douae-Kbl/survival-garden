// The survival maths, with no drawing in it. Also used by tests/survival.test.js.
(function (root) {
  // Turn a patient into the numbers the Cox model expects.
  // This must match pipeline/sql/03_gold.sql (a test checks that it does).
  function features(p) {
    return {
      age_decades: p.age / 10,
      postmenopausal: p.post ? 1 : 0,
      tumour_cm: p.size / 10,
      grade_2: p.grade === 2 ? 1 : 0,
      grade_3: p.grade === 3 ? 1 : 0,
      log_nodes: Math.log(1 + p.nodes),
      log_progesterone: Math.log(1 + p.pr),
      log_oestrogen: Math.log(1 + p.er),
      hormone_therapy: p.therapy ? 1 : 0,
    };
  }

  // Relative risk compared with the average patient in the trial (1 = average).
  function risk(model, p) {
    const x = features(p);
    let sum = 0;
    for (const f of model.features) sum += f.beta * (x[f.name] - f.mean);
    return Math.exp(sum);
  }

  // Cox model: S(t | patient) = S_average(t) ^ risk
  function curve(model, p) {
    const r = risk(model, p);
    return model.baseline.map((s) => Math.pow(s, r));
  }

  // Read a step curve (Kaplan-Meier) at a given month.
  function stepAt(c, month) {
    let lo = 0,
      hi = c.months.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (c.months[mid] <= month) lo = mid + 1;
      else hi = mid;
    }
    return lo === 0 ? 1 : c.survival[lo - 1];
  }

  // What has happened to this patient by a given month?
  function stateAt(p, month) {
    if (month < p.months) return "blooming";
    return p.event ? "event" : "closed";
  }

  const api = { features, risk, curve, stepAt, stateAt };
  if (typeof module !== "undefined") module.exports = api;
  else root.Survival = api;
})(typeof window !== "undefined" ? window : globalThis);
