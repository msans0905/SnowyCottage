// A 5x7 pixel alphabet, stored as rows of 5 bits.
const GLYPHS: Record<string, string> = {
  A: '0e11111f111111', B: '1e11111e11111e', C: '0e11101010110e', D: '1e11111111111e', E: '1f10101e10101f', F: '1f10101e101010',
  G: '0e11101713110f', H: '1111111f111111', I: '0e04040404040e', J: '0702020202120c', K: '11121418141211', L: '1010101010101f',
  M: '111b1515111111', N: '11191513111111', O: '0e11111111110e', P: '1e11111e101010', Q: '0e11111115120d', R: '1e11111e141211',
  S: '0f10100e01011e', T: '1f040404040404', U: '1111111111110e', V: '11111111110a04', W: '1111111515150a', X: '11110a040a1111',
  Y: '11110a04040404', Z: '1f01020408101f',
  0: '0e11131519110e', 1: '040c040404040e', 2: '0e11010204081f', 3: '1f02040201110e', 4: '02060a121f0202', 5: '1f101e0101110e',
  6: '0608101e11110e', 7: '1f010204080808', 8: '0e11110e11110e', 9: '0e11110f01020c',
  '/': '01010204081010', '?': '0e110102040004', '%': '18190204081303', '.': '00000000000c0c', ',': '000000000c0408', '!': '04040404040004', ':': '000c0c000c0c00', "'": '0c040800000000', '-': '0000001f000000', ' ': '00000000000000',
};

export const textWidth = (t: string, scale = 1) => (t.length * 6 - 1) * scale;

export function drawText(g: CanvasRenderingContext2D, text: string, cx: number, y: number, scale = 1, color = '#fff', shadow = '#2a2140') {
  const x0 = Math.round(cx - textWidth(text, scale) / 2);
  const pass = (dx: number, dy: number, c: string) => {
    g.fillStyle = c;
    [...text.toUpperCase()].forEach((ch, i) => {
      const bits = GLYPHS[ch] ?? GLYPHS[' '];
      for (let r = 0; r < 7; r++) {
        const row = parseInt(bits.slice(r * 2, r * 2 + 2), 16);
        for (let b = 0; b < 5; b++) if (row & (16 >> b)) g.fillRect(x0 + (i * 6 + b) * scale + dx, Math.round(y) + r * scale + dy, scale, scale);
      }
    });
  };
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1], [0, 2]]) pass(dx * scale, dy * scale, shadow);
  pass(0, 0, color);
}
