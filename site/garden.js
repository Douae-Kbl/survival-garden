// One bed of flowers on the snow, one flower per patient. How a flower looks is in snow.js.
(function () {
  const S = window.Survival;

  // One patient: a flower, the print it left behind, or a small dot when nobody knows.
  function drawPatient(ctx, x, y, r, p, month) {
    const state = S.stateAt(p, month);
    if (state === "closed") return Snow.circle(ctx, x, y, r * .28, Snow.PAINT.lilac[1]);
    if (state === "blooming") return Snow.flower(ctx, x, y, r, Snow.PETALS[p.id % 4]);
    Snow.flower(ctx, x, y, r);
    ctx.globalAlpha = Math.max(0, 1 - (month - p.months));   // the flower takes one month to disappear
    if (ctx.globalAlpha > 0) Snow.flower(ctx, x, y, r, Snow.PETALS[p.id % 4]);
    ctx.globalAlpha = 1;
  }

  // Recurrences first, in the order they happened, then everyone else, longest followed first.
  // So prints spread from the left, dots spread from the right, and the flowers that are left are easy to see.
  const order = (a, b) => b.event - a.event || (a.event ? a.months - b.months : b.months - a.months);

  class Bed {
    constructor(canvas, patients) {
      this.canvas = canvas;
      this.patients = [...patients].sort(order);
    }

    size(width, columns) {
      this.cell = width / columns;
      this.rows = Math.ceil(this.patients.length / columns);
      this.ctx = Snow.fit(this.canvas, width, this.rows * this.cell + 6);   // 6 more for the last shadow
      this.width = width;
    }

    // Flowers are planted column by column, from the left.
    place(i) { return [(Math.floor(i / this.rows) + .5) * this.cell, (i % this.rows + .5) * this.cell]; }

    draw(month, active) {
      this.ctx.clearRect(0, 0, this.width, this.rows * this.cell + 6);
      const r = Math.round(this.cell * 4.4) / 10;
      this.patients.forEach((p, i) => { if (p !== active) drawPatient(this.ctx, ...this.place(i), r, p, month); });
      const i = this.patients.indexOf(active);
      if (i >= 0) drawPatient(this.ctx, ...this.place(i), r * 1.5, active, month);
    }

    find(event) {
      const b = this.canvas.getBoundingClientRect();
      const col = Math.floor((event.clientX - b.left) / this.cell), row = Math.floor((event.clientY - b.top) / this.cell);
      return row < 0 || row >= this.rows ? undefined : this.patients[col * this.rows + row];
    }
  }

  window.Bed = Bed;
  window.drawPatient = drawPatient;
})();
