// A small line chart with a cursor. Each line is named at its end, so no colours to look up.
(function () {
  const NS = "http://www.w3.org/2000/svg";
  const DASH = ["", "7 5", "2 4"];
  const el = (name, attrs, text) => {
    const e = document.createElementNS(NS, name);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (text !== undefined) e.textContent = text;
    return e;
  };

  // series: [{ name, at(month) -> 0..1, step: boolean, months: [...] }]
  function lineChart(box, { series, lastMonth, onMonth }) {
    const W = Math.max(300, box.clientWidth), H = 320, M = { l: 46, r: 12, t: 12, b: 50 };
    const x = (m) => M.l + (m / lastMonth) * (W - M.l - M.r);
    const y = (v) => H - M.b - v * (H - M.t - M.b);
    const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, role: "img",
      "aria-label": "Share of patients without recurrence over time: " + series.map((s) => s.name).join(", ") });
    for (const v of [0, 0.25, 0.5, 0.75, 1]) {
      svg.append(el("line", { class: "grid", x1: M.l, x2: W - M.r, y1: y(v), y2: y(v) }));
      svg.append(el("text", { x: M.l - 8, y: y(v) + 5, "text-anchor": "end" }, Math.round(v * 100) + "%"));
    }
    for (let m = 0; m <= lastMonth; m += 12)
      svg.append(el("text", { x: x(m), y: H - M.b + 20, "text-anchor": "middle" }, m));
    svg.append(el("text", { x: (M.l + W - M.r) / 2, y: H - 6, "text-anchor": "middle" }, "Months since joining the trial"));

    series.forEach((s, i) => {
      let d = `M${x(0)},${y(1)}`, last = 1;
      for (const m of s.months) {
        if (m > lastMonth || m === 0) continue;
        const v = s.at(m);
        d += s.step ? `L${x(m)},${y(last)}L${x(m)},${y(v)}` : `L${x(m)},${y(v)}`;
        last = v;
      }
      if (s.step && s.months[s.months.length - 1] > lastMonth) d += `L${x(lastMonth)},${y(last)}`;
      svg.append(el("path", { class: "curve", d, "stroke-dasharray": DASH[i] }));
    });
    const cursor = el("line", { class: "cursor", y1: M.t, y2: H - M.b });
    svg.append(cursor);

    // Names: above the highest line, below the others, near the right end where the lines are apart.
    [...series].sort((a, b) => b.at(lastMonth) - a.at(lastMonth)).forEach((s, i) => {
      const from = lastMonth * 0.72;
      const at = i === 0 ? y(s.at(from)) - 9 : y(s.at(lastMonth)) + 19;
      const t = el("text", { class: "name", x: W - M.r, y: at, "text-anchor": "end" }, s.name);
      t.style.cssText = "paint-order:stroke;stroke:#fff;stroke-width:5px";
      svg.append(t);
    });

    const tip = document.createElement("div");
    tip.className = "tip"; tip.hidden = true;
    box.replaceChildren(svg, tip);

    function setCursor(m) {
      const cx = x(Math.min(m, lastMonth));
      cursor.setAttribute("x1", cx); cursor.setAttribute("x2", cx);
    }
    svg.addEventListener("pointermove", (e) => {
      const r = svg.getBoundingClientRect(), px = ((e.clientX - r.left) / r.width) * W;
      const m = Math.round(Math.max(0, Math.min(1, (px - M.l) / (W - M.l - M.r))) * lastMonth);
      if (onMonth) onMonth(m); else setCursor(m);
      const lines = ["Month " + m, ...series.map((s) => `${Math.round(s.at(m) * 100)}%  ${s.name}`)];
      tip.replaceChildren(...lines.map((t, i) => {
        const d = document.createElement(i ? "div" : "strong"); d.textContent = t; return d;
      }));
      tip.hidden = false;
      const left = (x(m) / W) * r.width;
      tip.style.left = Math.max(0, left > r.width / 2 ? left - tip.offsetWidth - 14 : left + 14) + "px";
      tip.style.top = "8px";
    });
    svg.addEventListener("pointerleave", () => { tip.hidden = true; });
    return { setCursor };
  }
  window.Charts = { lineChart };
})();
