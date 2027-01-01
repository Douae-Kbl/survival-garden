// Everything the page draws.
//   Draw.fit(canvas, width, height)            sets the size and returns a sharp drawing context
//   Draw.circle(ctx, x, y, radius, "#fff")
//   Draw.flower(ctx, x, y, radius, colour)    a flower, or a pale one if there is no colour
//   Draw.bar(share, "brand")                   a bar, filled from 0 to 1, as a page element
const Draw = (() => {
  const PAINT = { rose: "#d9486e", leaf: "#2f7358", slate: "#5b6b8c", quiet: "#aebdb5" };
  const PETALS = ["#d9486e", "#e8718f", "#f2a0b4", "#e2597c"],
    HEART = "#f5c451",
    PALE = "#dde1e5", // a flower after the cancer returned or she died
    DOT = "#8b94a0"; // the follow-up ended

  function fit(canvas, width, height) {
    const k = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * k);
    canvas.height = Math.round(height * k);
    canvas.style.width = width + "px";
    canvas.style.height = height + "px";
    const ctx = canvas.getContext("2d");
    ctx.setTransform(k, 0, 0, k, 0, 0);
    return ctx;
  }

  const circle = (ctx, x, y, r, colour) => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(x, y, Math.max(0, r), 0, 7);
    ctx.fill();
  };

  function flower(ctx, x, y, r, colour) {
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
      circle(ctx, x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.45, colour ?? PALE);
    }
    circle(ctx, x, y, r * 0.5, colour ?? PALE);
    circle(ctx, x, y, r * 0.24, colour ? HEART : "#fff");
  }

  function bar(share, paint) {
    const track = document.createElement("span"),
      fill = document.createElement("span");
    track.className = "track";
    fill.style.cssText = `width:${share * 100}%;background:${PAINT[paint]}`;
    track.append(fill);
    return track;
  }

  return { PAINT, PETALS, DOT, fit, circle, flower, bar };
})();
