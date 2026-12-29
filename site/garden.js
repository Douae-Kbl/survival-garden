// Draws the flowers. drawFlower() is the place to change how a plant looks.
(function () {
  const cfg = window.GARDEN_CONFIG.flower;
  const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const scale = (v, a, b, lo, hi) => lo + (hi - lo) * Math.max(0, Math.min(1, (v - a) / (b - a)));

  // Same number for the same patient every time, so the garden never jumps around.
  function noise(id, salt) {
    const x = Math.sin(id * 127.1 + salt * 311.7) * 43758.5453;
    return x - Math.floor(x);
  }

  function colours() {
    return {
      therapy: css("--series-1"), none: css("--series-2"), stem: css("--stem"),
      seed: css("--seed"), closed: css("--closed"), core: css("--core"), ink: css("--ink"),
    };
  }

  // Data -> shape
  function shape(p) {
    return {
      petals: Math.round(Math.max(cfg.minPetals, Math.min(cfg.maxPetals, p.nodes + cfg.minPetals - 1))),
      length: scale(p.size, 5, 70, cfg.minPetalLength, cfg.maxPetalLength),
    };
  }

  function stemHeight(p, month, lastMonth) {
    return scale(Math.min(month, p.months), 0, lastMonth, cfg.minStem, cfg.maxStem);
  }

  // Draw one plant with its foot at (x, y).
  function drawFlower(ctx, p, x, y, stem, state, c, k = 1) {
    const { petals, length } = shape(p);
    const lean = (noise(p.id || 1, 1) - 0.5) * 22 * k;
    const h = stem * k, len = length * k;
    const hx = x + lean, hy = y - h;

    ctx.strokeStyle = c.stem;
    ctx.lineWidth = 1.2 * k;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x, y - h * 0.55, hx, hy);
    ctx.stroke();

    if (state === "seed") {
      // a dandelion clock: thin spokes with a dot at each end
      ctx.strokeStyle = ctx.fillStyle = c.seed;
      ctx.lineWidth = 0.8 * k;
      const spokes = petals + 5;
      for (let i = 0; i < spokes; i++) {
        const a = (i / spokes) * Math.PI * 2;
        const ex = hx + Math.cos(a) * len * 0.85, ey = hy + Math.sin(a) * len * 0.85;
        ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(ex, ey); ctx.stroke();
        ctx.beginPath(); ctx.arc(ex, ey, 1.1 * k, 0, 7); ctx.fill();
      }
      return { hx, hy };
    }
    if (state === "closed") {
      // a closed bud
      ctx.fillStyle = c.closed;
      ctx.beginPath();
      ctx.ellipse(hx, hy - len * 0.35, len * 0.32, len * 0.62, lean * 0.02, 0, 7);
      ctx.fill();
      return { hx, hy };
    }
    ctx.fillStyle = p.therapy ? c.therapy : c.none;
    ctx.globalAlpha = 0.86;
    const turn = noise(p.id || 1, 2) * Math.PI;
    const width = Math.min(len * 0.3, (Math.PI * len * 0.62) / petals);
    for (let i = 0; i < petals; i++) {
      const a = turn + (i / petals) * Math.PI * 2;
      ctx.beginPath();
      ctx.ellipse(hx + Math.cos(a) * len * 0.58, hy + Math.sin(a) * len * 0.58, len * 0.48, width, a, 0, 7);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = c.core;
    ctx.beginPath(); ctx.arc(hx, hy, Math.max(1.6 * k, len * 0.2), 0, 7); ctx.fill();
    return { hx, hy };
  }

  function fit(canvas) {
    const ratio = window.devicePixelRatio || 1;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
    }
    const ctx = canvas.getContext("2d");
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, w, h);
    return { ctx, w, h };
  }

  // Give every patient a place: `rank` decides left to right, noise decides depth.
  function layout(patients, rank, w, h) {
    const n = patients.length;
    const k = w < 600 ? 0.62 : 1;
    const top = cfg.maxStem * k + cfg.maxPetalLength + 4;
    return patients
      .map((p) => ({
        p, k,
        x: 14 + ((rank.get(p.id) + 0.5) / n) * (w - 28),
        y: top + Math.pow(noise(p.id, 3), 0.8) * (h - top - 6),
      }))
      .sort((a, b) => a.y - b.y); // back rows first
  }

  function drawGarden(canvas, places, month, lastMonth, active) {
    const { ctx } = fit(canvas);
    const c = colours();
    let activePlace = null;
    for (const s of places) {
      const state = window.Survival.stateAt(s.p, month);
      Object.assign(s, drawFlower(ctx, s.p, s.x, s.y, stemHeight(s.p, month, lastMonth), state, c, s.k));
      if (s.p.id === active) activePlace = s;
    }
    if (activePlace) {
      ctx.strokeStyle = c.ink; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(activePlace.hx, activePlace.hy, 19 * activePlace.k + 2, 0, 7); ctx.stroke();
    }
    return activePlace;
  }

  window.Garden = { drawFlower, drawGarden, layout, noise, fit, colours, stemHeight };
})();
