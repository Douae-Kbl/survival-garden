// Marks for a page of white snow, like the simple version of the main website.
// Things are either laid on the snow (a flower, a disc) or pressed into it (a print, a line).
//   Snow.fit(canvas, width, height)             sets the size and returns a sharp drawing context
//   Snow.disc(ctx, x, y, radius, "red")         lies on the snow
//   Snow.hollow(ctx, x, y, radius)              is pressed into it
//   Snow.flower(ctx, x, y, radius, colour)      a flower, or the print it left if there is no colour
//   Snow.bar(share, "red")                      a bar, filled from 0 to 1, as a page element
const Snow = (() => {
  const SNOW = "#ffffff",
    LIGHT = "#eadcf1";
  // Each paint: the colour, and the darker edge it gets where it is pressed in
  const PAINT = {
    lilac: ["#c4a0d8", "#a583c8"],
    red: ["#d3123c", "#97092a"],
    teal: ["#11807c", "#0a5553"],
    plum: ["#5b2a86", "#3d1650"],
  };
  const PETALS = ["#d3123c", "#e8385c", "#f4708c", "#c40f4a"],
    HEART = "#f6b955";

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
  const petals = (ctx, x, y, r, colour) => {
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
      circle(ctx, x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.45, colour);
    }
    circle(ctx, x, y, r * 0.5, colour);
  };

  // Pressed in: the light catches the lower edge, the upper edge is in shadow. shape(dx, dy, smaller, colour) draws it.
  function press(shape, edge, paint = PAINT.lilac) {
    shape(edge * 0.5, edge, 0, LIGHT);
    shape(0, 0, 0, paint[1]);
    shape(edge * 0.3, edge * 0.6, edge * 0.6, paint[0]);
  }
  const edgeOf = (r) => Math.max(0.8, Math.min(3, r * 0.2));

  function hollow(ctx, x, y, r) {
    press((dx, dy, less, colour) => circle(ctx, x + dx, y + dy, r - less, colour), edgeOf(r));
  }

  function disc(ctx, x, y, r, paint) {
    const e = edgeOf(r);
    circle(ctx, x, y, r + Math.min(1.5, r * 0.2), SNOW); // a little snow around it keeps neighbours apart
    circle(ctx, x + e * 0.6, y + e, r, PAINT.lilac[1]);
    circle(ctx, x, y, r, PAINT[paint][0]);
  }

  function flower(ctx, x, y, r, colour) {
    const e = edgeOf(r);
    if (!colour) return press((dx, dy, less, c) => petals(ctx, x + dx, y + dy, r - less, c), e);
    petals(ctx, x + e * 0.6, y + e, r, PAINT.lilac[1]);
    petals(ctx, x, y, r, colour);
    circle(ctx, x, y, r * 0.24, HEART);
  }

  function bar(share, paint) {
    const track = document.createElement("span"),
      fill = document.createElement("span");
    track.className = "track";
    fill.style.cssText = `width:${share * 100}%;background:${PAINT[paint][0]}`;
    track.append(fill);
    return track;
  }

  return { SNOW, LIGHT, PAINT, PETALS, fit, press, circle, hollow, disc, flower, bar };
})();
