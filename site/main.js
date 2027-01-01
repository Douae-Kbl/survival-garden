// Connects the controls, the garden, the curves and the model.
(function () {
  const cfg = window.GARDEN_CONFIG,
    { patients, curves, model } = window.GARDEN_DATA;
  const S = window.Survival;
  const $ = (id) => document.getElementById(id);
  const make = (tag, text, props) =>
    Object.assign(document.createElement(tag), { textContent: text ?? "" }, props);
  const pct = (v) => Math.round(v * 100) + "%";
  const state = { month: cfg.startMonth, playing: false, beds: [], active: null, bed: null, chart: null };

  $("title").textContent = cfg.title;
  $("intro").textContent = cfg.intro;
  for (const id of ["home", "home-end"]) {
    $(id).href = location.hash === "#walk" ? cfg.homeFromWalk : cfg.home;
    $(id).textContent = id === "home" ? cfg.homeText : "Back to " + cfg.homeText;
  }

  // how the women can be grouped. The names must match the curves made by the pipeline.
  const GROUPS = {
    nodes: [
      ["1 to 3 nodes", (p) => p.nodes <= 3, "red"],
      ["4 to 9 nodes", (p) => p.nodes > 3 && p.nodes < 10, "teal"],
      ["10 or more nodes", (p) => p.nodes >= 10, "plum"],
    ],
    grade: [
      ["Grade 1", (p) => p.grade === 1, "red"],
      ["Grade 2", (p) => p.grade === 2, "teal"],
      ["Grade 3", (p) => p.grade === 3, "plum"],
    ],
    therapy: [
      ["Hormone therapy", (p) => p.therapy, "red"],
      ["No hormone therapy", (p) => !p.therapy, "plum"],
    ],
    all: [["All patients", () => true, "red"]],
  };
  const NAMES = { nodes: (n) => n.replace("nodes", "affected nodes") };

  function plant() {
    const key = $("group").value;
    state.active = null;
    state.beds = GROUPS[key].map(([name, test, paint]) => {
      const canvas = make("canvas", "", { tabIndex: 0 }),
        box = make("div", "", { className: "bed" }),
        head = make("div");
      const bed = new Bed(canvas, patients.filter(test));
      Object.assign(bed, {
        name,
        paint,
        title: (NAMES[key] ?? String)(name),
        curve: curves[key][name],
        note: make("span"),
      });
      canvas.setAttribute("role", "img");
      canvas.setAttribute(
        "aria-label",
        `${bed.title}: ${bed.patients.length} flowers, one per woman. Use the arrow keys to move between them.`,
      );
      head.append(make("h3", bed.title), bed.note);
      box.append(head, canvas);
      listen(bed);
      return bed;
    });
    $("beds").replaceChildren(...state.beds.map((b) => b.canvas.parentNode));
    size();
  }
  function size() {
    const width = $("beds").clientWidth,
      columns = innerWidth <= 860 ? cfg.columnsOnPhone : cfg.columns;
    for (const b of state.beds) b.size(width, columns);
    drawCurves();
    draw();
  }
  function when(month) {
    const m = Math.floor(month + 1e-6),
      y = Math.floor(m / 12),
      rest = m % 12;
    const n = (k, word) => `${k} ${word}${k === 1 ? "" : "s"}`;
    return m === 0 ? "Start" : [y && n(y, "year"), rest && n(rest, "month")].filter(Boolean).join(", ");
  }
  function draw() {
    for (const b of state.beds) {
      b.draw(state.month, state.active);
      b.note.replaceChildren(
        make("b", pct(S.stepAt(b.curve, state.month))),
        ` of ${b.patients.length} women still well`,
      );
    }
    $("clock").textContent = when(state.month);
    $("month").value = state.month;
    $("month").setAttribute("aria-valuetext", when(state.month));
    if (state.chart) state.chart.cursor(state.month);
    showTip();
  }
  function showTip() {
    const tip = $("tip"),
      p = state.active,
      bed = state.bed;
    tip.hidden = !p;
    if (!p) return;
    const lines = [
      {
        blooming: "Still well",
        event: `Recurrence or death after ${when(p.months)}`,
        closed: `Follow-up ended after ${when(p.months)}`,
      }[S.stateAt(p, state.month)],
      `Age ${p.age}, grade ${p.grade} tumour of ${p.size} mm`,
      `${p.nodes} affected lymph node${p.nodes === 1 ? "" : "s"}, ${p.therapy ? "hormone therapy" : "no hormone therapy"}`,
    ];
    tip.replaceChildren(...lines.map((t, i) => make(i ? "div" : "strong", t)));
    const outer = tip.parentNode.getBoundingClientRect(),
      b = bed.canvas.getBoundingClientRect(),
      [px, py] = bed.place(bed.patients.indexOf(p));
    const x = b.left - outer.left + px,
      y = b.top - outer.top + py;
    tip.style.left = Math.max(8, Math.min(outer.width - tip.offsetWidth - 8, x - tip.offsetWidth / 2)) + "px";
    tip.style.top = y - tip.offsetHeight - bed.cell + "px";
  }
  function listen(bed) {
    const point = (p) => {
      if (p !== state.active) {
        state.active = p;
        state.bed = bed;
        draw();
      }
    };
    const c = bed.canvas;
    c.addEventListener("pointermove", (e) => {
      if (e.pointerType === "mouse") point(bed.find(e));
    });
    c.addEventListener("click", (e) => point(bed.find(e)));
    c.addEventListener("pointerleave", (e) => {
      if (e.pointerType === "mouse") point(undefined);
    });
    c.addEventListener("blur", () => point(undefined));
    c.addEventListener("keydown", (e) => {
      const step = { ArrowDown: 1, ArrowUp: -1, ArrowRight: bed.rows, ArrowLeft: -bed.rows }[e.key];
      if (!step) return;
      e.preventDefault();
      const n = bed.patients.length,
        i = bed.patients.indexOf(state.active);
      point(bed.patients[i < 0 ? 0 : (i + step + n) % n]);
    });
  }

  function setMonth(m) {
    state.month = Math.max(0, Math.min(cfg.lastMonth, m));
    draw();
  }
  let last = 0;
  function tick(t) {
    if (!state.playing) return;
    setMonth(state.month + (((t - last) / 1000) * cfg.lastMonth) / cfg.playSeconds);
    last = t;
    if (state.month >= cfg.lastMonth) stop();
    else requestAnimationFrame(tick);
  }
  function stop() {
    state.playing = false;
    $("play").textContent = "Play";
  }
  let played = false;
  $("play").onclick = () => {
    if (state.playing) return stop();
    if (!played || state.month >= cfg.lastMonth) state.month = 0;
    played = state.playing = true;
    $("play").textContent = "Pause";
    last = performance.now();
    requestAnimationFrame(tick);
  };
  $("month").max = cfg.lastMonth;
  $("month").oninput = (e) => {
    played = true;
    stop();
    setMonth(+e.target.value);
  };
  $("group").onchange = plant;

  function drawCurves() {
    const end = (b) => S.stepAt(b.curve, cfg.lastMonth),
      sorted = [...state.beds].sort((a, b) => end(b) - end(a));
    const best = sorted[0],
      worst = sorted.at(-1),
      low = (b) => b.title[0].toLowerCase() + b.title.slice(1);
    $("km-title").textContent =
      best === worst
        ? `After five years, ${pct(end(best))} are still well`
        : `After five years, ${pct(end(best))} are still well with ${low(best)}. With ${low(worst)}, it is ${pct(end(worst))}.`.replace(
            "With no",
            "Without",
          );
    const small = innerWidth <= 860,
      short = (name) =>
        small
          ? name
              .replace(/ nodes$/, "")
              .replace(/hormone therapy/i, "therapy")
              .replace(/^t/, "T")
          : name;
    state.chart = lineChart($("km"), {
      label: $("km-title").textContent,
      right: small ? 108 : 190,
      height: small ? 340 : 440,
      x: {
        from: 0,
        to: cfg.lastMonth,
        ticks: [0, 12, 24, 36, 48, 60].map((m) => [
          m,
          m === 0 && !small ? "Start" : m === 60 && !small ? "5 years" : m / 12,
        ]),
      },
      y: { from: 0, to: 1, ticks: [0, 0.5, 1].map((v) => [v, pct(v)]) },
      lines: state.beds.map((b) => {
        const points = Array.from({ length: cfg.lastMonth + 1 }, (_, m) => [m, S.stepAt(b.curve, m)]);
        return { points, paint: b.paint, end: [pct(end(b)), short(b.name)], width: small ? 9 : 11 };
      }),
      onMove: (m) => {
        played = true;
        stop();
        setMonth(m);
      },
      tip: (m) => [when(m), ...state.beds.map((b) => `${pct(S.stepAt(b.curve, m))}, ${b.name}`)],
    });
  }

  const me = { age: 52, size: 25, nodes: 3, pr: 33, er: 36, grade: 2, therapy: false, post: false };
  function field(text, control) {
    const l = make("label"),
      s = make("span", text);
    l.append(s, control);
    $("form").append(l);
    return s;
  }
  for (const [key, text, min, max] of [
    ["nodes", "Affected lymph nodes", 1, 30],
    ["size", "Tumour size in mm", 5, 100],
    ["age", "Age", 25, 80],
    ["pr", "Progesterone receptor", 0, 500],
    ["er", "Oestrogen receptor", 0, 500],
  ]) {
    const input = make("input", "", { type: "range", min, max, value: me[key] }),
      out = make("b", " " + me[key]);
    field(text, input).append(out);
    input.oninput = () => {
      me[key] = +input.value;
      out.textContent = " " + input.value;
      drawMe();
    };
  }
  function choice(text, options, start, set) {
    const select = make("select");
    options.forEach((t, i) => select.add(new Option(t, i)));
    select.value = start;
    select.onchange = () => {
      set(+select.value);
      drawMe();
    };
    field(text, select);
  }
  choice("Tumour grade", ["Grade 1", "Grade 2", "Grade 3"], 1, (i) => {
    me.grade = i + 1;
  });
  choice("Hormone therapy", ["No", "Yes"], 0, (i) => {
    me.therapy = i === 1;
  });
  choice("Menopause", ["Before", "After"], 0, (i) => {
    me.post = i === 1;
  });
  $("form").onsubmit = (e) => e.preventDefault();

  function drawMe() {
    const chance = S.curve(model, me),
      five = Math.round(chance[60] * 100);
    $("answer").textContent = `Of 100 women like her, about ${five} would still be well after five years`;
    $("compare").textContent =
      `After three years it would be ${Math.round(chance[36] * 100)}. ` +
      `For the average woman in the trial it is ${Math.round(model.baseline[36] * 100)} after three years and ${Math.round(model.baseline[60] * 100)} after five.`;
    const c = $("hundred"),
      columns = 20,
      cell = Math.min(34, c.parentNode.clientWidth / columns),
      ctx = Snow.fit(c, cell * columns, cell * 5);
    for (let i = 0; i < 100; i++)
      Snow.flower(
        ctx,
        (Math.floor(i / 5) + 0.5) * cell,
        ((i % 5) + 0.5) * cell,
        Math.round(cell * 4.4) / 10,
        i < 100 - five ? undefined : Snow.PETALS[(i * 7) % 4],
      );
  }

  const cox = model.scores.find((s) => s.model === "Cox model");
  $("score-title").textContent = `The model ranks ${pct(cox.cIndex)} of pairs correctly`;
  for (const s of model.scores) {
    const li = make("li"),
      row = make("div");
    row.append(make("span", s.model), make("b", pct(s.cIndex)));
    li.append(row, Snow.bar(s.cIndex, s === cox ? "red" : "plum"));
    $("scores").append(li);
  }

  for (const c of document.querySelectorAll("[data-key]")) {
    const kind = c.dataset.key,
      p = { id: 1, months: kind === "blooming" ? 99 : 0, event: kind === "event" };
    drawPatient(Snow.fit(c, 36, 36), 17, 17, 14, p, 50);
  }
  plant();
  drawMe();
  let width = innerWidth;
  addEventListener("resize", () => {
    if (innerWidth !== width) {
      width = innerWidth;
      size();
      drawMe();
    }
  });
})();
