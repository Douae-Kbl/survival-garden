// A loom: paints a grid of knots as small tufts of wool. The same wool as the rug on douae-kbl.github.io.
//   const loom = new Loom(canvas, columns, rows, width in pixels);
//   loom.weave((column, row) => wool);   only knots that changed are painted again
const IVORY = 0, BLACK = 1, RED = 2, PLAIN = 3;

const Loom = (() => {
  const WOOL = [[246, 239, 224], [27, 24, 24], [226, 42, 22], [176, 164, 142]]; // ivory, black, red, undyed
  const TONES = 7, SHAPES = 4;   // hand-dyed wool is never one flat colour
  const sheets = new Map();

  // Repeatable random numbers, so the rug looks the same on every visit.
  const noise = (a, b) => {
    let h = Math.imul(a + 7, 374761393) ^ Math.imul(b + 13, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };

  // One picture of a tuft for each wool, tone and shape, all on one sheet.
  function dye(k) {
    if (sheets.has(k)) return sheets.get(k);
    const sheet = document.createElement("canvas");
    sheet.width = k * TONES * SHAPES;
    sheet.height = k * WOOL.length;
    const ctx = sheet.getContext("2d"), img = ctx.createImageData(sheet.width, sheet.height);
    for (let y = 0; y < sheet.height; y++) for (let x = 0; x < sheet.width; x++) {
      const wool = WOOL[Math.floor(y / k)], cell = Math.floor(x / k);
      const tone = Math.floor(cell / SHAPES) / (TONES - 1) - 0.5, shape = cell % SHAPES;
      const u = (x % k + 0.5) / k, v = (y % k + 0.5) / k;
      const lean = u + (v - 0.5) * (0.35 + shape * 0.06);
      const ridge = Math.sin(Math.PI * Math.min(1, Math.max(0, lean)));
      const hollow = Math.pow(Math.sin(Math.PI * v), 0.5);
      const fibre = (noise(Math.floor(lean * 9) + shape * 40, Math.floor(v * 3)) - 0.5) * 0.12;
      const light = 0.74 + 0.32 * ridge * hollow + (0.5 - v) * 0.1 + fibre + tone * 0.13;
      const i = 4 * (y * sheet.width + x), lift = wool[0] < 60 ? 26 * ridge * hollow : 0;
      for (let ch = 0; ch < 3; ch++) img.data[i + ch] = wool[ch] * light + lift * (1 + tone);
      img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    sheets.set(k, sheet);
    return sheet;
  }

  return class {
    constructor(canvas, cols, rows, width) {
      const k = Math.max(4, Math.ceil(width * Math.min(devicePixelRatio || 1, 2) / cols));
      Object.assign(this, { canvas, cols, rows, k, sheet: dye(k), knot: width / cols });
      canvas.width = cols * k;
      canvas.height = rows * k;
      canvas.style.width = width + "px";
      canvas.style.height = rows * this.knot + "px";
      this.woven = new Int8Array(cols * rows).fill(-1);
      this.ctx = canvas.getContext("2d");
    }

    weave(wool) {
      const { ctx, sheet, k, cols } = this;
      for (let r = 0; r < this.rows; r++) for (let c = 0; c < cols; c++) {
        const w = wool(c, r), at = r * cols + c;
        if (this.woven[at] === w) continue;
        this.woven[at] = w;
        const batch = Math.floor(r / 9), t = (r % 9) / 9;   // slow drift, where one batch of wool ran out
        const drift = noise(batch, 3) * (1 - t) + noise(batch + 1, 3) * t;
        const tone = Math.min(TONES - 1, Math.floor((drift * 0.6 + noise(c, r) * 0.4) * TONES));
        const shape = Math.floor(noise(r, c + 500) * SHAPES);
        ctx.drawImage(sheet, (tone * SHAPES + shape) * k, w * k, k, k, c * k, r * k, k, k);
      }
    }

    // Which knot is under the pointer?
    at(event) {
      const b = this.canvas.getBoundingClientRect();
      return [Math.floor((event.clientX - b.left) / this.knot), Math.floor((event.clientY - b.top) / this.knot)];
    }

    static noise = noise;
  };
})();
