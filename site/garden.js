// One bed of porcelain flowers, one flower per patient. The glaze is in porcelain.js.
(function () {
  const S = window.Survival;

  // One flower. `month` decides whether it is white, blue or only a bead.
  function drawPatient(ctx, x, y, r, p, month) {
    const state = S.stateAt(p, month);
    if (state === "closed") return Porcelain.bead(ctx, x, y, r * .3, "pale");
    Porcelain.flower(ctx, x, y, r, "white");
    if (state === "event") {
      ctx.globalAlpha = Math.min(1, month - p.months);   // the blue glaze takes one month to appear
      Porcelain.flower(ctx, x, y, r, "cobalt");
      ctx.globalAlpha = 1;
    }
  }

  // Recurrences first, in the order they happened, then everyone else, longest followed first.
  // So blue spreads from the left, beads spread from the right, and what stays white is easy to see.
  const order = (a, b) => b.event - a.event || (a.event ? a.months - b.months : b.months - a.months);

  class Bed {
    constructor(canvas, patients) {
      this.canvas = canvas;
      this.patients = [...patients].sort(order);
    }

    size(width, columns) {
      this.cell = width / columns;
      this.rows = Math.ceil(this.patients.length / columns);
      this.ctx = Porcelain.fit(this.canvas, width, this.rows * this.cell + 6);   // 6 more for the last shadow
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
