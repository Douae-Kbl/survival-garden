// Connects the controls, the garden and the charts.
(function () {
  const cfg = window.GARDEN_CONFIG, { patients, curves, model } = window.GARDEN_DATA;
  const S = window.Survival, G = window.Garden;
  const $ = (id) => document.getElementById(id);
  const pct = (v) => Math.round(v * 100) + "%";
  const SERIES = ["var(--series-1)", "var(--series-2)", "var(--series-3)"];
  const state = { month: 0, playing: false, active: null, places: [], km: null };

  $("title").textContent = cfg.title;
  $("intro").textContent = cfg.intro;

  // ---- the garden
  const byId = new Map(patients.map((p) => [p.id, p]));
  const risks = new Map(patients.map((p) => [p.id, S.risk(model, p)]));
  const orders = {
    random: (p) => G.noise(p.id, 9), nodes: (p) => p.nodes, age: (p) => p.age,
    size: (p) => p.size, risk: (p) => risks.get(p.id),
  };
  function place() {
    const key = orders[$("order").value];
    const sorted = [...patients].sort((a, b) => key(a) - key(b) || G.noise(a.id, 9) - G.noise(b.id, 9));
    const rank = new Map(sorted.map((p, i) => [p.id, i]));
    state.places = G.layout(patients, rank, $("garden").clientWidth, $("garden").clientHeight);
  }
  function draw() {
    const spot = G.drawGarden($("garden"), state.places, state.month, cfg.lastMonth, state.active);
    $("clock").textContent = "Month " + Math.floor(state.month);
    $("month").value = state.month;
    const n = { blooming: 0, seed: 0, closed: 0 };
    for (const p of patients) n[S.stateAt(p, state.month)]++;
    $("counts").textContent = `${n.blooming} still in bloom, ${n.seed} gone to seed, ${n.closed} closed.`;
    if (state.km) state.km.setCursor(state.month);
    showTip(spot);
  }
  function showTip(spot) {
    const tip = $("tip");
    if (!spot) { tip.hidden = true; return; }
    const p = byId.get(state.active), now = S.stateAt(p, state.month);
    const what = { blooming: "Recurrence-free so far",
      seed: `Recurrence or death at month ${Math.floor(p.months)}`,
      closed: `Follow-up ended at month ${Math.floor(p.months)}` }[now];
    const lines = [what, `Age ${p.age}, grade ${p.grade} tumour, ${p.size} mm`,
      `${p.nodes} affected lymph node${p.nodes === 1 ? "" : "s"}`,
      p.therapy ? "Had hormone therapy" : "No hormone therapy",
      `Model: ${pct(S.curve(model, p)[36])} chance of 3 recurrence-free years`];
    tip.replaceChildren(...lines.map((t, i) => {
      const e = document.createElement(i ? "div" : "strong"); e.textContent = t; return e;
    }));
    tip.hidden = false;
    const w = $("garden").clientWidth;
    tip.style.left = Math.max(0, Math.min(w - 232, spot.hx > w / 2 ? spot.hx - 250 : spot.hx + 24)) + "px";
    tip.style.top = Math.max(0, spot.hy - 60) + "px";
  }
  function setMonth(m) { state.month = Math.max(0, Math.min(cfg.lastMonth, m)); draw(); }

  let last = 0;
  function tick(t) {
    if (!state.playing) return;
    setMonth(state.month + ((t - last) / 1000) * (cfg.lastMonth / cfg.playSeconds));
    last = t;
    if (state.month >= cfg.lastMonth) stop(); else requestAnimationFrame(tick);
  }
  function stop() { state.playing = false; $("play").textContent = state.month >= cfg.lastMonth ? "Replay" : "Play"; }
  $("play").onclick = () => {
    if (state.playing) return stop();
    if (state.month >= cfg.lastMonth) state.month = 0;
    state.playing = true; $("play").textContent = "Pause";
    last = performance.now(); requestAnimationFrame(tick);
  };
  $("month").max = cfg.lastMonth;
  $("month").oninput = (e) => { stop(); setMonth(+e.target.value); stop(); };
  $("order").value = cfg.startOrder;
  $("order").onchange = () => { place(); draw(); };

  $("garden").addEventListener("pointermove", (e) => {
    const r = e.target.getBoundingClientRect();
    const mx = e.clientX - r.left, my = e.clientY - r.top;
    let best = null, dist = 26;
    for (const s of state.places) {
      const d = Math.hypot(s.hx - mx, s.hy - my);
      if (d < dist) { dist = d; best = s.p.id; }
    }
    if (best !== state.active) { state.active = best; draw(); }
  });
  $("garden").addEventListener("pointerleave", () => { state.active = null; draw(); });
  $("garden").addEventListener("blur", () => { state.active = null; draw(); });
  $("garden").addEventListener("keydown", (e) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const row = [...state.places].sort((a, b) => a.x - b.x);
    const i = row.findIndex((s) => s.p.id === state.active);
    state.active = row[(i + step + row.length) % row.length].p.id;
    draw();
  });

  // ---- Kaplan-Meier chart
  const nodeOrder = ["1 to 3 nodes", "4 to 9 nodes", "10 or more nodes"];
  function drawKm() {
    const groups = curves[$("split").value];
    const names = Object.keys(groups).sort((a, b) => nodeOrder.indexOf(a) - nodeOrder.indexOf(b));
    const series = names.map((name, i) => ({
      name, colour: SERIES[i], step: true, months: groups[name].months, at: (m) => S.stepAt(groups[name], m),
    }));
    state.km = window.Charts.lineChart($("km"), {
      series, lastMonth: cfg.lastMonth, onMonth: (m) => { stop(); setMonth(m); stop(); },
    });
    state.km.setCursor(state.month);
    $("km-legend").replaceChildren(...(series.length < 2 ? [] : series.map((s) => {
      const li = document.createElement("li"), key = document.createElement("i");
      key.className = "key"; key.style.background = s.colour; li.append(key, s.name); return li;
    })));
    $("km-table").replaceChildren(table(["Group", "1 year", "3 years", "5 years"],
      series.map((s) => [s.name, ...[12, 36, 60].map((m) => pct(s.at(m)))])));
  }
  $("split").onchange = drawKm;

  function table(head, rows) {
    const wrap = document.createElement("div"); wrap.className = "scroll";
    const t = document.createElement("table");
    const add = (cells, tag, parent) => {
      const tr = document.createElement("tr");
      for (const c of cells) { const e = document.createElement(tag); e.textContent = c; tr.append(e); }
      parent.append(tr);
    };
    add(head, "th", t.createTHead());
    const body = t.createTBody();
    rows.forEach((r) => add(r, "td", body));
    wrap.append(t); return wrap;
  }

  // ---- plant your own
  const FIELDS = [
    ["age", "Age", 25, 80, 52], ["size", "Tumour size (mm)", 5, 100, 25],
    ["nodes", "Affected lymph nodes", 1, 30, 3], ["pr", "Progesterone receptor (fmol)", 0, 500, 33],
    ["er", "Oestrogen receptor (fmol)", 0, 500, 36],
  ];
  const mine = { id: 7, grade: 2, post: false, therapy: false, months: Infinity };
  function label(text, control) {
    const l = document.createElement("label"), s = document.createElement("span");
    s.append(text); l.append(s, control); $("planter").append(l); return s;
  }
  for (const [key, text, min, max, start] of FIELDS) {
    mine[key] = start;
    const input = Object.assign(document.createElement("input"), { type: "range", min, max, value: start });
    const out = document.createElement("span"); out.className = "value"; out.textContent = " " + start;
    label(text, input).append(out);
    input.oninput = () => { mine[key] = +input.value; out.textContent = " " + input.value; drawMine(); };
  }
  function choice(text, options, set) {
    const sel = document.createElement("select");
    options.forEach(([v, t]) => sel.add(new Option(t, v)));
    sel.onchange = () => { set(sel.value); drawMine(); };
    label(text, sel);
    return sel;
  }
  choice("Tumour grade", [["1", "Grade 1"], ["2", "Grade 2"], ["3", "Grade 3"]], (v) => { mine.grade = +v; }).value = "2";
  choice("Hormone therapy", [["no", "No"], ["yes", "Yes"]], (v) => { mine.therapy = v === "yes"; });
  choice("Menopause", [["pre", "Before"], ["post", "After"]], (v) => { mine.post = v === "post"; });
  $("planter").onsubmit = (e) => e.preventDefault();

  function drawMine() {
    const c = S.curve(model, mine);
    const { ctx, w, h } = G.fit($("planted"));
    G.drawFlower(ctx, mine, w / 2, h - 4, 46, "blooming", G.colours(), 1.8);
    $("answer").textContent = `The model gives ${pct(c[36])} for three recurrence-free years and ${pct(c[60])} for five. ` +
      `The average patient has ${pct(model.baseline[36])} and ${pct(model.baseline[60])}.`;
    const line = (curve) => (m) => curve[Math.round(m)];
    window.Charts.lineChart($("predicted"), {
      lastMonth: cfg.lastMonth,
      series: [
        { name: "Average patient", colour: "var(--seed)", months: model.months, at: line(model.baseline) },
        { name: "Your flower", colour: "var(--series-1)", months: model.months, at: line(c) },
      ],
    }).setCursor(36);
  }

  // ---- model quality
  $("scores").append(table(["Model", "Ranks two patients correctly", "Error of its probabilities (Brier)"],
    model.scores.map((s) => [s.model, pct(s.cIndex), s.brier.toFixed(3)])));
  $("score-note").textContent =
    "Measured on patients each model had not seen (5-fold cross-validation, repeated 5 times). A coin flip ranks 50% correctly. " +
    "The random forest does no better than the simpler Cox model, so the page uses the Cox model, which also fits in a few lines of JavaScript.";

  // ---- start
  function resize() { place(); draw(); drawMine(); keys(); }
  function keys() {
    for (const [id, st] of [["key-seed", "seed"], ["key-closed", "closed"]]) {
      const { ctx } = G.fit($(id));
      G.drawFlower(ctx, { id: 3, nodes: 6, size: st === "seed" ? 40 : 60 }, 11, st === "seed" ? 13 : 20, 0, st, G.colours(), st === "seed" ? 0.9 : 1);
    }
  }
  drawKm(); resize();
  addEventListener("resize", resize);
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", resize);
})();
