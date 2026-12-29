// Turns each patient into a small woven flower. flower() is the place to change how one looks.
(function () {
  const cfg = window.GARDEN_CONFIG;
  const WIDE = 7, TALL = 12, EDGE = 5;   // knots per flower, and the border around the garden

  // Which knots around the centre are petals? The more affected lymph nodes, the fuller the flower.
  const HEADS = [
    { upTo: 3, petal: (x, y) => (y === 2 ? x % 2 === 0 : y === -1 ? Math.abs(x) < 2 : y === -2 ? x === 0 : true) }, // tulip
    { upTo: 9, petal: (x, y) => x === 0 || y === 0 || Math.abs(x) === Math.abs(y) },  // eight petals
    { upTo: Infinity, petal: (x, y) => Math.abs(x) + Math.abs(y) < 4 },               // full
  ];

  function stem(p, month) {
    const share = Math.min(1, Math.min(month, p.months) / cfg.lastMonth);
    return 1 + Math.round(share * (cfg.tallestStem - 1));
  }

  // The wool at (x, y): x is the distance from the stem, y the height above the ground.
  function flower(p, month, x, y) {
    if (Math.abs(x) > 2 || y < 0) return IVORY;
    const height = stem(p, month), state = window.Survival.stateAt(p, month);
    const leaf = (x === 1 && y === 1 && height > 2) || (x === -1 && y === 2 && height > 4);
    if (y < height) return x === 0 || leaf ? BLACK : IVORY;
    const up = y - height - 2;                                     // distance from the flower's centre
    if (state === "closed") return x === 0 && up === -2 ? PLAIN : IVORY;   // only a bud is left
    if (up > 2) return IVORY;
    if (x === 0 && up === 0 && p.therapy) return IVORY;            // open centre: hormone therapy
    const head = HEADS.find((h) => p.nodes <= h.upTo);
    return head.petal(x, up) ? (state === "event" ? RED : BLACK) : IVORY;
  }

  class Garden {
    constructor(canvas) { this.canvas = canvas; }

    // sorted: patients in the order they are planted, column by column from the left
    plant(sorted, width, phone) {
      this.cols = phone ? cfg.columnsOnPhone : cfg.columns;
      this.rows = Math.ceil(sorted.length / this.cols);
      this.sorted = sorted;
      const across = this.cols * WIDE + 2 * EDGE, down = this.rows * TALL + 2 * EDGE;
      if (!this.loom || this.loom.cols !== across || this.width !== width) this.loom = new Loom(this.canvas, across, down, width);
      this.width = width;
    }

    index(col, row) {
      if (col < 0 || row < 0 || col >= this.cols || row >= this.rows) return -1;
      // The last row can be short; its flowers belong to the first columns.
      const short = this.cols * this.rows - this.sorted.length, full = this.cols - short;
      if (row === this.rows - 1 && col >= full) return -1;
      return col < full ? col * this.rows + row : full * this.rows + (col - full) * (this.rows - 1) + row;
    }

    draw(month) {
      const { cols, rows } = this.loom;
      this.loom.weave((c, r) => {
        if (c < 2 || r < 2 || c >= cols - 2 || r >= rows - 2) return BLACK;
        const col = Math.floor((c - EDGE) / WIDE), row = Math.floor((r - EDGE) / TALL);
        const i = this.index(col, row);
        if (i < 0) return IVORY;
        return flower(this.sorted[i], month, (c - EDGE) % WIDE - 3, TALL - 1 - (r - EDGE) % TALL);
      });
    }

    find(event) {
      const [c, r] = this.loom.at(event);
      return this.sorted[this.index(Math.floor((c - EDGE) / WIDE), Math.floor((r - EDGE) / TALL))];
    }

    // Where a flower is on the page, in pixels from the corner of the garden.
    box(p) {
      for (let col = 0; col < this.cols; col++) for (let row = 0; row < this.rows; row++) {
        if (this.sorted[this.index(col, row)] !== p) continue;
        const k = this.loom.knot;
        return { x: (EDGE + col * WIDE) * k, y: (EDGE + row * TALL) * k, w: WIDE * k, h: TALL * k };
      }
    }
  }

  // A single flower on its own piece of rug.
  function swatch(canvas, p, month, width, tall = 9, border = false) {
    const cols = border ? 13 : 7, rows = tall + (border ? 6 : 0), pad = border ? 3 : 0;
    new Loom(canvas, cols, rows, width).weave((c, r) => {
      if (border && (c < 1 || r < 1 || c >= cols - 1 || r >= rows - 1)) return BLACK;
      return flower(p, month, c - (cols - 1) / 2, rows - 1 - pad - r);
    });
  }

  window.Garden = Garden;
  window.Garden.swatch = swatch;
})();
