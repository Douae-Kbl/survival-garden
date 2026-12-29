// A line chart with porcelain lines. Each line carries its own label, so there is no legend to look up.
//   lineChart(box, { lines, x, y, height, label, left, right, bottom, onMove, tip })
//     lines  [{ points: [[x, y], ...], glaze, main, width, beads, end: [value, name] }]
//     x, y   { from, to, ticks: [[value, text], ...] }
//     notes  [{ x, y, text, value, dx, dy, anchor, main }]
//     tip    (x) => ["Heading", "line", ...]
//   returns { cursor(x) }
const lineChart = (() => {
  const make = (name, attrs, text) => {
    const e = document.createElementNS("http://www.w3.org/2000/svg", name);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (text !== undefined) e.textContent = text;
    return e;
  };

  return function (box, { lines, x, y, height = 380, label, left = 48, right = 24, bottom = 34, notes = [], onMove, tip }) {
    const W = Math.max(280, box.clientWidth), H = height, T = 16;
    const X = (v) => left + (v - x.from) / (x.to - x.from) * (W - left - right);
    const Y = (v) => T + (y.to - v) / (y.to - y.from) * (H - T - bottom);
    const svg = make("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": label });

    for (const [v, text] of y.ticks) {
      svg.append(make("line", { class: "grid", x1: left, x2: W - right, y1: Y(v), y2: Y(v) }));
      svg.append(make("text", { x: left - 14, y: Y(v) + 5, "text-anchor": "end" }, text));
    }
    for (const [v, text] of x.ticks) svg.append(make("text", { x: X(v), y: H - 6, "text-anchor": "middle" }, text));

    const cursor = make("line", { class: "cursor", y1: T, y2: H - bottom, visibility: "hidden" });
    svg.append(cursor);

    const soft = make("filter", { id: box.id + "-soft", filterUnits: "userSpaceOnUse", x: 0, y: 0, width: W, height: H + 40 });
    soft.append(make("feGaussianBlur", { stdDeviation: 5 }));
    svg.append(soft);

    // One rod is four strokes on top of each other: shadow, dark side, colour, reflection.
    for (const l of lines) {
      const [lit, colour, dark] = Porcelain.GLAZES[l.glaze], w = l.width ?? 9;
      const d = "M" + l.points.map(([a, b]) => `${X(a).toFixed(1)},${Y(b).toFixed(1)}`).join("L");
      for (const [stroke, width, dx, dy, opacity] of [["#14234f", w, 4, 10, .3], [dark, w, 0, 0, 1], [colour, w * .74, -w * .04, -w * .1, 1], [lit, w * .2, -w * .1, -w * .24, .85]])
        svg.append(make("path", { d, fill: "none", stroke, "stroke-width": width, opacity, transform: `translate(${dx} ${dy})`,
          "stroke-linecap": "round", "stroke-linejoin": "round", ...(opacity === .3 && { filter: `url(#${box.id}-soft)` }) }));
    }

    // Labels at the end of the lines, moved apart if they would touch
    const ends = lines.filter((l) => l.end).map((l) => ({ l, at: Y(l.points.at(-1)[1]) })).sort((a, b) => a.at - b.at);
    for (let i = 1; i < ends.length; i++) ends[i].at = Math.max(ends[i].at, ends[i - 1].at + 48);
    const over = ends.length ? Math.max(0, ends.at(-1).at - (H - bottom - 14)) : 0;
    for (const { l, at } of ends) {
      const main = l.main ? " main" : "", tx = W - right + 18;
      svg.append(make("text", { class: "value" + main, x: tx, y: at - over + 4 }, l.end[0]));
      svg.append(make("text", { class: "name" + main, x: tx, y: at - over + 22 }, l.end[1]));
    }
    for (const n of notes) {
      const main = n.main ? " main" : "", at = { x: X(n.x) + (n.dx ?? 0), "text-anchor": n.anchor ?? "middle" };
      if (n.value) svg.append(make("text", { class: "value" + main, ...at, y: Y(n.y) + (n.dy ?? -40) }, n.value));
      svg.append(make("text", { class: "name" + main, ...at, y: Y(n.y) + (n.dy ?? -40) + (n.value ? 20 : 0) }, n.text));
    }

    const card = document.createElement("div");
    card.className = "tip"; card.hidden = true;
    box.replaceChildren(svg, card);

    const api = {
      cursor(v) {
        cursor.setAttribute("x1", X(v)); cursor.setAttribute("x2", X(v)); cursor.setAttribute("visibility", "visible");
      },
    };
    svg.addEventListener("pointermove", (e) => {
      const r = svg.getBoundingClientRect(), scale = W / r.width;
      const v = Math.max(x.from, Math.min(x.to, x.from + ((e.clientX - r.left) * scale - left) / (W - left - right) * (x.to - x.from)));
      if (onMove) onMove(v);
      if (!tip) return;
      const [head, ...rest] = tip(v);
      card.replaceChildren(Object.assign(document.createElement("strong"), { textContent: head }),
        ...rest.map((t) => Object.assign(document.createElement("div"), { textContent: t })));
      card.hidden = false;
      const px = X(v) / scale;
      card.style.left = Math.max(0, px > r.width / 2 ? px - card.offsetWidth - 18 : px + 18) + "px";
      card.style.top = "10px";
    });
    svg.addEventListener("pointerleave", () => { card.hidden = true; });
    return api;
  };
})();
