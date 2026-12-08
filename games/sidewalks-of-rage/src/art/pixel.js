// Tiny pixel-art canvas toolkit: integer-only drawing, stamped thick lines, outline pass.
export const OUTLINE = '#14101c';

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  return { c, ctx };
}

export const px = (ctx, x, y, color, w = 1, h = 1) => {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
};

// Thick line from (x0,y0) to (x1,y1) stamped with w×w squares.
export function thick(ctx, x0, y0, x1, y1, w, color) {
  ctx.fillStyle = color;
  const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 1.5));
  const o = Math.floor(w / 2);
  for (let i = 0; i <= n; i += 1) {
    const t = i / n;
    ctx.fillRect(Math.round(x0 + (x1 - x0) * t) - o, Math.round(y0 + (y1 - y0) * t) - o, w, w);
  }
}

// Filled ellipse-ish blob with integer spans.
export function blob(ctx, cx, cy, rx, ry, color) {
  ctx.fillStyle = color;
  for (let y = -ry; y <= ry; y += 1) {
    const span = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y * y) / ((ry + 0.5) * (ry + 0.5)))));
    ctx.fillRect(Math.round(cx - span), Math.round(cy + y), span * 2 + 1, 1);
  }
}

// Trapezoid between two horizontal-ish spans (used for torsos / coats).
export function trap(ctx, topCx, topY, topHalf, botCx, botY, botHalf, color) {
  ctx.fillStyle = color;
  const rows = Math.max(1, Math.round(botY - topY));
  for (let i = 0; i <= rows; i += 1) {
    const t = i / rows;
    const cx = topCx + (botCx - topCx) * t;
    const hw = topHalf + (botHalf - topHalf) * t;
    ctx.fillRect(Math.round(cx - hw), Math.round(topY + i), Math.round(hw * 2) + 1, 1);
  }
}

// Draw along an axis: pixels at (origin + u*along + v*across). Used for rotated props.
export function axisRect(ctx, ox, oy, ang, u0, u1, v0, v1, color) {
  const ux = Math.sin(ang);
  const uy = Math.cos(ang);
  const vx = -uy;
  const vy = ux;
  ctx.fillStyle = color;
  for (let u = u0; u <= u1; u += 0.5) {
    for (let v = v0; v <= v1; v += 0.5) {
      ctx.fillRect(Math.round(ox + ux * u + vx * v), Math.round(oy + uy * u + vy * v), 1, 1);
    }
  }
}

// 1px dark outline around every opaque pixel (4-neighbourhood), in place.
export function outline(ctx, w, h, color = OUTLINE) {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const solid = (x, y) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] > 40;
  const marks = [];
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      if (solid(x, y)) continue;
      if (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1)) marks.push(x, y);
    }
  }
  ctx.fillStyle = color;
  for (let i = 0; i < marks.length; i += 2) ctx.fillRect(marks[i], marks[i + 1], 1, 1);
}

export function mirror(src) {
  const { c, ctx } = makeCanvas(src.width, src.height);
  ctx.translate(src.width, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(src, 0, 0);
  return c;
}

// 3x5 pixel font for tiny in-art lettering (signs drawn into the stage canvases).
const GLYPHS = {
  A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110', E: '111100110100111',
  F: '111100110100100', G: '011100101101011', H: '101101111101101', I: '111010010010111', J: '001001001101010',
  K: '101101110101101', L: '100100100100111', M: '101111111101101', N: '110101101101101', O: '010101101101010',
  P: '110101110100100', Q: '010101101110011', R: '110101110101101', S: '011100010001110', T: '111010010010010',
  U: '101101101101111', V: '101101101101010', W: '101101111111101', X: '101101010101101', Y: '101101010010010',
  Z: '111001010100111', 0: '111101101101111', 1: '010110010010111', 2: '110001010100111', 3: '110001010001110',
  4: '101101111001001', 5: '111100110001110', 6: '011100111101111', 7: '111001010010010', 8: '111101111101111',
  9: '111101111001110', ' ': '000000000000000', '.': '000000000000010', ',': '000000000010100', '!': '010010010000010',
  '?': '110001010000010', '-': '000000111000000', "'": '010010000000000', '&': '010101010101011', '%': '101001010100101',
  '$': '011110010011110', ':': '000010000010000', '(': '010100100100010', ')': '010001001001010', '/': '001001010100100',
  '#': '101111101111101', '+': '000010111010000', '"': '101101000000000'
};
export function pixelText(ctx, text, x, y, color, scale = 1) {
  ctx.fillStyle = color;
  let cx = x;
  for (const ch of String(text).toUpperCase()) {
    const g = GLYPHS[ch] || GLYPHS[' '];
    for (let i = 0; i < 15; i += 1) {
      if (g[i] === '1') ctx.fillRect(cx + (i % 3) * scale, y + Math.floor(i / 3) * scale, scale, scale);
    }
    cx += 4 * scale;
  }
  return cx - x;
}
export const pixelTextWidth = (text, scale = 1) => String(text).length * 4 * scale - scale;
