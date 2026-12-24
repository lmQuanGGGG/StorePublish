import { INKS } from "./desk";

// Những thứ trang tự viết lên ảnh để đặt vào cảnh: tên khu sơn trên mặt bàn và các thẻ màu, đều bằng đúng phông của trang.

/** Tên khu, mỗi dòng một phần tử; chữ trắng trên nền trong suốt. */
export function writeWords(lines: readonly string[], family: string, small: boolean) {
  const canvas = document.createElement("canvas"), pen = canvas.getContext("2d");
  if (!pen) return null;
  const size = small ? 190 : 300, set = () => {
    pen.font = `760 ${size}px ${family}`;
    pen.fontStretch = "expanded";
    pen.letterSpacing = `${-0.04 * size}px`;
    pen.textBaseline = "alphabetic";
    pen.fillStyle = "#fff";
  };
  set();
  const wide = Math.max(...lines.map((line) => pen.measureText(line).width)), step = size * 1.06;
  // Bề ngang tối thiểu, để tên ngắn không bị phóng quá to so với tên dài.
  canvas.width = Math.ceil(Math.max(wide + size * 0.12, size * 5.4));
  canvas.height = Math.ceil(step * lines.length + size * 0.32);
  set();
  lines.forEach((line, index) => pen.fillText(line, size * 0.05, size * 0.98 + step * index));
  return canvas;
}

/** Thẻ màu: mã màu ở trên, để khi xoè như quạt thẻ nào cũng đọc được mã. */
export function writeInks(family: string) {
  return INKS.flat().map((ink) => {
    const canvas = document.createElement("canvas"), pen = canvas.getContext("2d");
    canvas.width = 310;
    canvas.height = 450;
    if (pen) {
      pen.fillStyle = "#fbf9f4";
      pen.fillRect(0, 0, 310, 450);
      pen.fillStyle = ink;
      pen.fillRect(0, 92, 310, 358);
      pen.fillStyle = "#1c1d20";
      pen.font = `640 36px ${family}`;
      pen.letterSpacing = "-1px";
      pen.fillText(ink, 20, 60);
    }
    return [ink, canvas] as const;
  });
}
