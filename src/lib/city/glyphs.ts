/** A 3 by 5 pixel alphabet for signs in the city: capitals and digits. */
const GLYPHS: Record<string, string> = {
  A: "010101111101101",
  B: "110101110101110",
  C: "011100100100011",
  D: "110101101101110",
  E: "111100110100111",
  F: "111100110100100",
  G: "011100101101011",
  J: "001001001101010",
  L: "100100100100111",
  M: "101111111101101",
  N: "110101101101101",
  O: "111101101101111",
  P: "110101110100100",
  R: "110101110101101",
  S: "011100010001110",
  T: "111010010010010",
  U: "101101101101111",
  V: "101101101101010",
  Y: "101101010010010",
  0: "111101101101111",
  1: "010110010010111",
  2: "110001010100111",
  3: "110001010001110",
  4: "101101111001001",
  5: "111100110001110",
  6: "011100111101111",
  7: "111001010010010",
  8: "111101111101111",
  9: "111101111001110",
};

export const signWidth = (text: string) => text.length * 4 - 1;

/** Draws text with its top left at x, y. `dot` is the size of one pixel. */
export function drawSign(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  dot: number,
) {
  [...text.toUpperCase()].forEach((ch, i) => {
    const glyph = GLYPHS[ch];
    if (!glyph) return;
    for (let n = 0; n < 15; n++) {
      if (glyph[n] !== "1") continue;
      const left = Math.round(x + (i * 4 + (n % 3)) * dot);
      const top = Math.round(y + Math.floor(n / 3) * dot);
      const right = Math.round(x + (i * 4 + (n % 3) + 1) * dot);
      const bottom = Math.round(y + (Math.floor(n / 3) + 1) * dot);
      ctx.fillRect(left, top, Math.max(1, right - left), Math.max(1, bottom - top));
    }
  });
}
