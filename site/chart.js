// A line chart with lines pressed into the snow. Each line carries its own label, so there is no legend to look up.
//   lineChart(box, { lines, x, y, height, label, left, right, bottom, onMove, tip })
//     lines  [{ points: [[x, y], ...], paint, width, end: [value, name] }]
//     x, y   { from, to, ticks: [[value, text], ...] }
//     notes  [{ x, y, text, value, dx, dy, anchor }]
//     tip    (x) => ["Heading", "line", ...]
//   returns { cursor(x) }
const lineChart = (() => {
  const make = (name, attrs, text) => {
    const e = document.createElementNS("http://www.w3.org/2000/svg", name);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (text !== undefined) e.textContent = text;
    return e;
  };

  return function (
    box,
    { lines, x, y, height = 380, label, left = 58, right = 24, bottom = 34, notes = [], onMove, tip },
  ) {
    const W = Math.max(280, box.clientWidth),
      H = height,
      T = 16;
    const X = (v) => left + ((v - x.from) / (x.to - x.from)) * (W - left - right);
    const Y = (v) => T + ((y.to - v) / (y.to - y.from)) * (H - T - bottom);
    const svg = make("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": label });

    for (const [v, text] of y.ticks) {
      svg.append(make("line", { class: "grid", x1: left, x2: W - right, y1: Y(v), y2: Y(v) }));
      svg.append(make("text", { x: left - 14, y: Y(v) + 5, "text-anchor": "end" }, text));
    }
    for (const [v, text] of x.ticks)
      svg.append(make("text", { x: X(v), y: H - 6, "text-anchor": "middle" }, text));

    const cursor = make("line", { class: "cursor", y1: T, y2: H - bottom, visibility: "hidden" });
    svg.append(cursor);

    // One line is three strokes: the lit edge below, the shaded edge above, the colour between them.
    for (const l of lines) {
      const [colour, edge] = Snow.PAINT[l.paint],
        w = l.width ?? 11;
      const d = "M" + l.points.map(([a, b]) => `${X(a).toFixed(1)},${Y(b).toFixed(1)}`).join("L");
      for (const [stroke, width, shift] of [
        [Snow.LIGHT, w, 0.2],
        [edge, w, 0],
        [colour, w * 0.72, 0.12],
      ])
        svg.append(
          make("path", {
            d,
            fill: "none",
            stroke,
            "stroke-width": width,
            transform: `translate(${(w * shift) / 2} ${w * shift})`,
            "stroke-linecap": "round",
            "stroke-linejoin": "round",
          }),
        );
    }

    // Labels at the end of the lines, moved apart if they would touch
    const ends = lines
      .filter((l) => l.end)
      .map((l) => ({ l, at: Y(l.points.at(-1)[1]) }))
      .sort((a, b) => a.at - b.at);
    for (let i = 1; i < ends.length; i++) ends[i].at = Math.max(ends[i].at, ends[i - 1].at + 58);
    const over = ends.length ? Math.max(0, ends.at(-1).at - (H - bottom - 20)) : 0;
    for (const { l, at } of ends) {
      const tx = W - right + 18;
      svg.append(make("text", { class: "value", x: tx, y: at - over + 4 }, l.end[0]));
      svg.append(make("text", { class: "name", x: tx, y: at - over + 25 }, l.end[1]));
    }
    for (const n of notes) {
      const at = { x: X(n.x) + (n.dx ?? 0), "text-anchor": n.anchor ?? "middle" };
      if (n.value) svg.append(make("text", { class: "value", ...at, y: Y(n.y) + (n.dy ?? -40) }, n.value));
      svg.append(
        make("text", { class: "name", ...at, y: Y(n.y) + (n.dy ?? -40) + (n.value ? 21 : 0) }, n.text),
      );
    }

    const card = document.createElement("div");
    card.className = "tip";
    card.hidden = true;
    box.replaceChildren(svg, card);

    const api = {
      cursor(v) {
        cursor.setAttribute("x1", X(v));
        cursor.setAttribute("x2", X(v));
        cursor.setAttribute("visibility", "visible");
      },
    };
    svg.addEventListener("pointermove", (e) => {
      const r = svg.getBoundingClientRect(),
        scale = W / r.width;
      const v = Math.max(
        x.from,
        Math.min(
          x.to,
          x.from + (((e.clientX - r.left) * scale - left) / (W - left - right)) * (x.to - x.from),
        ),
      );
      if (onMove) onMove(v);
      if (!tip) return;
      const [head, ...rest] = tip(v);
      card.replaceChildren(
        Object.assign(document.createElement("strong"), { textContent: head }),
        ...rest.map((t) => Object.assign(document.createElement("div"), { textContent: t })),
      );
      card.hidden = false;
      const px = X(v) / scale;
      card.style.left = Math.max(0, px > r.width / 2 ? px - card.offsetWidth - 18 : px + 18) + "px";
      card.style.top = "10px";
    });
    svg.addEventListener("pointerleave", () => {
      card.hidden = true;
    });
    return api;
  };
})();
