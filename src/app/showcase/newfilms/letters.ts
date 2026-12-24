import type { Alphabet } from "./relief";

// Viết sẵn từng chữ cái lên một tấm ảnh trong suốt để đứng trong cảnh 3D: mỗi chữ một ô riêng, kèm chỗ đứng của nó trong dòng.

const EM = 260, GAP = 40;
/** Chữ cao nhất (dấu trên chữ hoa) và thấp nhất (chân chữ g, p) so với dòng kẻ, tính theo cỡ chữ. */
const TOP = 0.98, BOTTOM = -0.26;

export function writeLetters(text: string, family: string, small: boolean): Alphabet | null {
  const canvas = document.createElement("canvas"), pen = canvas.getContext("2d");
  if (!pen) return null;
  const size = small ? EM * 0.6 : EM, font = `800 ${size}px ${family}`;
  const spacing = `${-0.045 * size}px`;
  const ready = () => {
    pen.font = font;
    pen.fontStretch = "expanded";
    pen.letterSpacing = spacing;
  };
  ready();
  const letters = Array.from(text), widths = letters.map((letter) => pen.measureText(letter).width);
  const starts = letters.map((_, index) => pen.measureText(letters.slice(0, index).join("")).width);
  const whole = pen.measureText(text).width, high = (TOP - BOTTOM) * size, pad = size * 0.06;
  canvas.width = Math.ceil(widths.reduce((sum, width) => sum + width + GAP + pad * 2, 0));
  canvas.height = Math.ceil(high);
  ready();
  pen.fillStyle = "#fff";
  pen.textBaseline = "alphabetic";
  let at = 0;
  const glyphs = letters.map((letter, index) => {
    pen.fillText(letter, at + pad, TOP * size);
    const part = [at / canvas.width, 0, (at + widths[index] + pad * 2) / canvas.width, 1] as const;
    at += widths[index] + GAP + pad * 2;
    return { part, x: (starts[index] - pad) / size, w: (widths[index] + pad * 2) / size };
  }).filter((_, index) => letters[index].trim());
  return { canvas, glyphs, width: whole / size, top: TOP, bottom: BOTTOM };
}
