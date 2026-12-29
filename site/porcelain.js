// Porcelain: glazed beads, flowers and rods, in the style of the main website.
//   Porcelain.bead(ctx, x, y, radius, "cobalt")     a round bead on a canvas
//   Porcelain.flower(ctx, x, y, radius, "white")    a small flower on a canvas
//   Porcelain.rod(share, "cobalt")                  a bar, filled from 0 to 1, as a page element
//   Porcelain.fit(canvas, width, height)            sets the size and returns a sharp drawing context
const Porcelain = (() => {
  // Each glaze: the lit side, the colour itself, the side in shadow
  const GLAZES = {
    white: ["#ffffff", "#f6f9fe", "#9fb4d6"],
    cobalt: ["#6f90e0", "#2348ad", "#112c7a"],
    mid: ["#86a9e6", "#3d6bbd", "#284e96"],
    light: ["#c3daf6", "#78a3db", "#507fbd"],
    pale: ["#dce7f4", "#c3d2e6", "#a3b6d0"],
  };
  const sharp = () => Math.min(devicePixelRatio || 1, 2);

  function fit(canvas, width, height) {
    const k = sharp();
    canvas.width = Math.round(width * k); canvas.height = Math.round(height * k);
    canvas.style.width = width + "px"; canvas.style.height = height + "px";
    const ctx = canvas.getContext("2d");
    ctx.setTransform(k, 0, 0, k, 0, 0);
    return ctx;
  }

  function ball(ctx, x, y, r, glaze, shine = 1) {
    const [lit, colour, dark] = GLAZES[glaze];
    const g = ctx.createRadialGradient(x - r * .35, y - r * .4, r * .05, x, y, r);
    g.addColorStop(0, lit); g.addColorStop(.5, colour); g.addColorStop(1, dark);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    ctx.fillStyle = `rgba(255,255,255,${.75 * shine})`;   // the window reflected in the glaze
    ctx.beginPath(); ctx.ellipse(x - r * .36, y - r * .42, r * .2, r * .12, -.7, 0, 7); ctx.fill();
  }

  function shadow(ctx, x, y, r) {
    const g = ctx.createRadialGradient(x + r * .25, y + r * .45, r * .3, x + r * .25, y + r * .45, r * 1.25);
    g.addColorStop(0, "rgba(20,35,79,.36)"); g.addColorStop(1, "rgba(20,35,79,0)");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x + r * .25, y + r * .45, r * 1.25, 0, 7); ctx.fill();
  }

  function bead(ctx, x, y, r, glaze) {
    shadow(ctx, x, y, r);
    ctx.fillStyle = "#e6edf5";   // a thin edge in the colour of the page keeps touching beads apart
    ctx.beginPath(); ctx.arc(x, y, r + Math.min(1.5, r * .2), 0, 7); ctx.fill();
    ball(ctx, x, y, r, glaze);
  }

  // A flower is painted once for each size and glaze, then copied, because a garden has hundreds.
  const sheets = new Map();
  function flower(ctx, x, y, r, glaze) {
    const key = [r, glaze, sharp()].join();
    if (!sheets.has(key)) {
      const c = document.createElement("canvas"), p = fit(c, r * 3, r * 3), m = r * 1.5;
      shadow(p, m, m, r * .95);
      for (let i = 0; i < 5; i++) {
        const a = i * Math.PI * 2 / 5 - Math.PI / 2;
        ball(p, m + Math.cos(a) * r * .54, m + Math.sin(a) * r * .54, r * .45, glaze, .7);
      }
      ball(p, m, m, r * .27, glaze === "white" ? "light" : "white", .6);
      sheets.set(key, c);
    }
    ctx.drawImage(sheets.get(key), x - r * 1.5, y - r * 1.5, r * 3, r * 3);
  }

  function rod(share, glaze) {
    const [lit, colour, dark] = GLAZES[glaze];
    const track = document.createElement("span"), fill = document.createElement("span");
    track.style.cssText = "display:block;height:20px;border-radius:20px;background:#f3f7fd;box-shadow:inset 0 2px 4px #14234f24";
    fill.style.cssText = `display:block;height:20px;border-radius:20px;min-width:${share > 0 ? 6 : 0}px;width:${share * 100}%;` +
      `background:linear-gradient(${colour}, ${lit} 26%, ${colour} 52%, ${dark});box-shadow:0 5px 9px #14234f38`;
    track.append(fill);
    return track;
  }

  return { GLAZES, fit, bead, flower, rod };
})();
