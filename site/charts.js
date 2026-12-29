// A small line chart with a cursor and a tooltip. Used for both charts on the page.
(function () {
  const NS = "http://www.w3.org/2000/svg";
  const W = 540, H = 300, M = { l: 44, r: 12, t: 12, b: 38 };
  const el = (name, attrs, text) => {
    const e = document.createElementNS(NS, name);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (text !== undefined) e.textContent = text;
    return e;
  };

  // series: [{ name, colour, at(month) -> 0..1, step: boolean, months: [...] }]
  function lineChart(box, { series, lastMonth, onMonth }) {
    const x = (m) => M.l + (m / lastMonth) * (W - M.l - M.r);
    const y = (v) => H - M.b - v * (H - M.t - M.b);
    const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, role: "img",
      "aria-label": "Share of patients recurrence-free over time: " + series.map((s) => s.name).join(", ") });
    for (const v of [0, 0.25, 0.5, 0.75, 1]) {
      svg.append(el("line", { class: "grid", x1: M.l, x2: W - M.r, y1: y(v), y2: y(v) }));
      svg.append(el("text", { x: M.l - 8, y: y(v) + 4, "text-anchor": "end" }, Math.round(v * 100) + "%"));
    }
    for (let m = 0; m <= lastMonth; m += 12)
      svg.append(el("text", { x: x(m), y: H - M.b + 18, "text-anchor": "middle" }, m));
    svg.append(el("text", { x: (M.l + W - M.r) / 2, y: H - 2, "text-anchor": "middle" }, "Months since joining the trial"));

    for (const s of series) {
      let d = `M${x(0)},${y(1)}`, last = 1;
      for (const m of s.months) {
        if (m > lastMonth || m === 0) continue;
        const v = s.at(m);
        d += s.step ? `L${x(m)},${y(last)}L${x(m)},${y(v)}` : `L${x(m)},${y(v)}`;
        last = v;
      }
      if (s.step && s.months[s.months.length - 1] > lastMonth) d += `L${x(lastMonth)},${y(last)}`;
      svg.append(el("path", { class: "curve", d, stroke: s.colour }));
    }
    const cursor = el("line", { class: "cursor", y1: M.t, y2: H - M.b });
    svg.append(cursor);
    const tip = document.createElement("div");
    tip.className = "tip"; tip.hidden = true;
    box.replaceChildren(svg, tip);

    function setCursor(m) {
      const cx = x(Math.min(m, lastMonth));
      cursor.setAttribute("x1", cx); cursor.setAttribute("x2", cx);
    }
    svg.addEventListener("pointermove", (e) => {
      const r = svg.getBoundingClientRect();
      const px = ((e.clientX - r.left) / r.width) * W;
      const m = Math.round(Math.max(0, Math.min(1, (px - M.l) / (W - M.l - M.r))) * lastMonth);
      if (onMonth) onMonth(m); else setCursor(m);
      const head = document.createElement("strong");
      head.textContent = "Month " + m;
      tip.replaceChildren(head);
      for (const s of series) {
        const row = document.createElement("div");
        const key = document.createElement("i");
        key.className = "key"; key.style.cssText = `display:inline-block;vertical-align:middle;margin-right:8px;background:${s.colour}`;
        const val = document.createElement("b");
        val.textContent = Math.round(s.at(m) * 100) + "% ";
        row.append(key, val, s.name);
        tip.append(row);
      }
      tip.hidden = false;
      const left = (x(m) / W) * r.width;
      tip.style.left = Math.max(0, left > r.width / 2 ? left - 242 : left + 12) + "px";
      tip.style.top = "8px";
    });
    svg.addEventListener("pointerleave", () => { tip.hidden = true; });
    return { setCursor };
  }
  window.Charts = { lineChart };
})();
