// Connects the controls, the garden and the charts.
(function () {
  const cfg = window.GARDEN_CONFIG, { patients, curves, model } = window.GARDEN_DATA;
  const S = window.Survival;
  const $ = (id) => document.getElementById(id);
  const pct = (v) => Math.round(v * 100) + "%";
  const state = { month: 0, playing: false, active: null, km: null };

  $("title").textContent = cfg.title;
  $("intro").textContent = cfg.intro;

  for (const id of ["home", "home-end"]) {
    $(id).href = cfg.home;
    $(id).textContent = id === "home" ? cfg.homeText : "Back to " + cfg.homeText;
  }

  // ---- the garden
  const garden = new window.Garden($("garden"));
  const mix = (p) => Loom.noise(p.id, 9);
  const risks = new Map(patients.map((p) => [p.id, S.risk(model, p)]));
  const orders = { random: mix, nodes: (p) => p.nodes, age: (p) => p.age, size: (p) => p.size, risk: (p) => risks.get(p.id) };
  function plant() {
    const key = orders[$("order").value];
    const sorted = [...patients].sort((a, b) => key(a) - key(b) || mix(a) - mix(b));
    garden.plant(sorted, $("stage").clientWidth, innerWidth <= 860);
  }
  function draw() {
    garden.draw(state.month);
    $("clock").textContent = "Month " + Math.floor(state.month);
    $("month").value = state.month;
    const n = { blooming: 0, event: 0, closed: 0 };
    for (const p of patients) n[S.stateAt(p, state.month)]++;
    $("counts").replaceChildren(...[[n.blooming, "in bloom"], [n.event, "red"], [n.closed, "only a bud"]].map(([k, t]) => {
      const row = document.createElement("span"), b = document.createElement("b");
      b.textContent = k; row.append(b, t); return row;
    }));
    if (state.km) state.km.setCursor(state.month);
    showTip();
  }
  function showTip() {
    const tip = $("tip"), mark = $("mark"), p = state.active;
    tip.hidden = mark.hidden = !p;
    if (!p) return;
    const months = (m) => `${Math.floor(m)} month${Math.floor(m) === 1 ? "" : "s"}`;
    const what = { blooming: "No recurrence so far", event: `Recurrence or death after ${months(p.months)}`,
      closed: `Follow-up ended after ${months(p.months)}` }[S.stateAt(p, state.month)];
    const lines = [what, `Age ${p.age}, grade ${p.grade} tumour of ${p.size} mm`,
      `${p.nodes} affected lymph node${p.nodes === 1 ? "" : "s"}, ${p.therapy ? "hormone therapy" : "no hormone therapy"}`,
      `Model estimate: ${pct(S.curve(model, p)[36])} chance of three years without recurrence`];
    tip.replaceChildren(...lines.map((t, i) => {
      const e = document.createElement(i ? "div" : "strong"); e.textContent = t; return e;
    }));
    const b = garden.box(p), w = $("stage").clientWidth;
    mark.style.cssText = `left:${b.x}px;top:${b.y}px;width:${b.w}px;height:${b.h}px`;
    tip.style.left = Math.max(0, Math.min(w - tip.offsetWidth, b.x + b.w / 2 - tip.offsetWidth / 2)) + "px";
    tip.style.top = (b.y > tip.offsetHeight + 12 ? b.y - tip.offsetHeight - 10 : b.y + b.h + 10) + "px";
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
  $("order").onchange = () => { plant(); draw(); };

  function point(p) { if (p !== state.active) { state.active = p; showTip(); } }
  $("garden").addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") point(garden.find(e)); });
  $("garden").addEventListener("click", (e) => point(garden.find(e)));
  $("garden").addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") point(undefined); });
  $("garden").addEventListener("blur", () => point(undefined));
  $("garden").addEventListener("keydown", (e) => {
    const step = { ArrowDown: 1, ArrowUp: -1, ArrowRight: garden.rows, ArrowLeft: -garden.rows }[e.key];
    if (!step) return;
    e.preventDefault();
    const n = patients.length, i = garden.sorted.indexOf(state.active);
    point(garden.sorted[i < 0 ? 0 : (i + step + n) % n]);
  });

  // ---- Kaplan-Meier chart
  const nodeOrder = ["1 to 3 nodes", "4 to 9 nodes", "10 or more nodes"];
  function drawKm() {
    const groups = curves[$("split").value];
    const names = Object.keys(groups).sort((a, b) => nodeOrder.indexOf(a) - nodeOrder.indexOf(b));
    const series = names.map((name) => ({
      name, step: true, months: groups[name].months, at: (m) => S.stepAt(groups[name], m),
    }));
    state.km = window.Charts.lineChart($("km"), {
      series, lastMonth: cfg.lastMonth, onMonth: (m) => { stop(); setMonth(m); stop(); },
    });
    state.km.setCursor(state.month);
    $("km-table").replaceChildren(table(["", "1 year", "3 years", "5 years"],
      series.map((s) => [s.name, ...[12, 36, 60].map((m) => pct(s.at(m)))])));
  }
  $("split").onchange = drawKm;

  function table(head, rows) {
    const t = document.createElement("table");
    const add = (cells, tag, parent) => {
      const tr = document.createElement("tr");
      for (const c of cells) { const e = document.createElement(tag); e.textContent = c; tr.append(e); }
      parent.append(tr);
    };
    add(head, "th", t.createTHead());
    const body = t.createTBody();
    rows.forEach((r) => add(r, "td", body));
    return t;
  }

  // ---- plant your own
  const FIELDS = [
    ["age", "Age", 25, 80, 52], ["size", "Tumour size (mm)", 5, 100, 25],
    ["nodes", "Affected lymph nodes", 1, 30, 3], ["pr", "Progesterone receptor", 0, 500, 33],
    ["er", "Oestrogen receptor", 0, 500, 36],
  ];
  const mine = { grade: 2, post: false, therapy: false, months: Infinity };
  function label(text, control) {
    const l = document.createElement("label"), s = document.createElement("span");
    s.append(text); l.append(s, control); $("planter").append(l); return s;
  }
  for (const [key, text, min, max, start] of FIELDS) {
    mine[key] = start;
    const input = Object.assign(document.createElement("input"), { type: "range", min, max, value: start });
    const out = document.createElement("b"); out.textContent = " " + start;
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
    window.Garden.swatch($("planted"), mine, 48, 130, 11, true);
    $("answer").textContent = `${pct(c[36])} chance of three years without recurrence, and ${pct(c[60])} of five. ` +
      `For the average patient it is ${pct(model.baseline[36])} and ${pct(model.baseline[60])}.`;
    const line = (curve) => (m) => curve[Math.round(m)];
    window.Charts.lineChart($("predicted"), {
      lastMonth: cfg.lastMonth,
      series: [
        { name: "Your flower", months: model.months, at: line(c) },
        { name: "Average patient", months: model.months, at: line(model.baseline) },
      ],
    }).setCursor(36);
  }

  // ---- model quality
  $("scores").append(table(["Model", "Pairs ranked correctly", "Brier error"],
    model.scores.map((s) => [s.model, pct(s.cIndex), s.brier.toFixed(3)])));

  // ---- start
  const KEYS = {
    bloom: { nodes: 5 }, event: { nodes: 5, event: true }, closed: { nodes: 5 },
    therapy: { nodes: 5, therapy: true }, many: { nodes: 12 },
  };
  for (const c of document.querySelectorAll("[data-key]")) {
    const kind = c.dataset.key, over = kind === "event" || kind === "closed";
    window.Garden.swatch(c, { ...KEYS[kind], months: over ? 20 : 99 }, 24, 40);
  }
  function resize() { plant(); draw(); drawKm(); drawMine(); }
  resize();
  let width = innerWidth;
  addEventListener("resize", () => { if (innerWidth !== width) { width = innerWidth; resize(); } });
  document.fonts.ready.then(() => { drawKm(); drawMine(); });
})();
