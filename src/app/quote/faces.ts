// Hình trên mặt các khối, vẽ bằng canvas lúc chạy. Mỗi mặt có hai tấm:
// - art: màu và chữ in; chỗ nào để trống thì hiện màu vỏ khối.
// - relief: độ cao (kênh đỏ, 128 là mặt phẳng, tối hơn là lõm, sáng hơn là gồ lên) và độ bóng (kênh lục).
// Toạ độ trong ô đi từ 0 tới 100, gốc ở góc trên bên trái.

export const FACES = ["android", "ios", "care", "account", "web", "app", "crm", "ai", "film", "ads", "side", "back", "inside", "board", "core", "meter"] as const;
export type Face = (typeof FACES)[number];
export const tileOf = (face: Face) => FACES.indexOf(face);

type Brush = CanvasRenderingContext2D;
type Draw = (art: Brush, relief: Brush) => void;

const INK = "#1b1c1f", GREY = "#8d8f91", HOT = "#f0581c", PAPER = "#f1efe9";
const FONT = '"Mona Sans", "Helvetica Neue", Arial, sans-serif';

const box = (g: Brush, x: number, y: number, w: number, h: number, r: number, fill: string) => {
  g.fillStyle = fill;
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fill();
};
const disc = (g: Brush, x: number, y: number, r: number, fill: string) => {
  g.fillStyle = fill;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
};
const text = (g: Brush, words: string, x: number, y: number, size: number, fill: string, align: CanvasTextAlign = "left", weight = 600) => {
  g.fillStyle = fill;
  g.font = `${weight} ${size}px ${FONT}`;
  g.textAlign = align;
  g.textBaseline = "alphabetic";
  g.fillText(words, x, y);
};
/** Màu của tấm relief: cao h (0..255), bóng s (0..255). */
const at = (h: number, s = 0) => `rgb(${h}, ${s}, 0)`;

/** Vít nhỏ ở góc. */
const screw = (art: Brush, relief: Brush, x: number, y: number) => {
  disc(relief, x, y, 2.5, at(84));
  disc(relief, x, y, 1.9, at(112, 120));
  disc(art, x, y, 1.9, "#a9aaa9");
  box(art, x - 1.1, y - 0.28, 2.2, 0.56, 0.2, "#4b4c4e");
  box(art, x - 0.28, y - 1.1, 0.56, 2.2, 0.2, "#4b4c4e");
};

const DRAW: Record<Face, Draw> = {
  // Android: nút phát tròn to, khe đèn nhỏ, chữ AAB (tên loại tệp đưa lên Google Play).
  android(art, relief) {
    disc(relief, 50, 53, 33, at(70));
    disc(art, 50, 53, 32.4, "#26272a");
    text(art, "AAB", 13, 18, 6.4, INK);
    disc(relief, 85.5, 15.6, 2.1, at(90, 255));
    disc(art, 85.5, 15.6, 1.8, HOT);
  },
  // iOS: công tắc gạt.
  ios(art, relief) {
    box(relief, 17, 35, 66, 37, 18.5, at(66));
    box(art, 17.6, 35.6, 64.8, 35.8, 17.9, "#232427");
    text(art, "IPA", 13, 18, 6.4, INK);
    disc(relief, 85.5, 15.6, 2.1, at(90, 255));
    disc(art, 85.5, 15.6, 1.8, INK);
    box(art, 30, 52.7, 8, 1.6, 0.8, HOT);
  },
  // Hỗ trợ trọn gói: núm vặn ba nấc, vì gói Pro bao xử lý ba vòng.
  care(art, relief) {
    disc(relief, 50, 54, 31, at(84));
    disc(art, 50, 54, 30.6, "#d2d0ca");
    for (let i = 0; i <= 12; i += 1) {
      const a = (-220 + (i / 12) * 260) * (Math.PI / 180), c = Math.cos(a), s = Math.sin(a), big = i % 4 === 0;
      art.strokeStyle = big ? INK : GREY;
      art.lineWidth = big ? 1.1 : 0.6;
      art.beginPath();
      art.moveTo(50 + c * 34, 54 + s * 34);
      art.lineTo(50 + c * (big ? 38.5 : 37), 54 + s * (big ? 38.5 : 37));
      art.stroke();
    }
    text(art, "PRO", 13, 18, 6.4, INK);
  },
  account(art, relief) {
    box(relief, 16, 41, 68, 8, 4, at(40));
    box(art, 16.4, 41.4, 67.2, 7.2, 3.6, "#0d0e10");
    text(art, "DEV", 13, 18, 6.4, INK);
    disc(relief, 85.5, 15.6, 2.1, at(90, 255));
    disc(art, 85.5, 15.6, 1.8, HOT);
  },
  // Trang web hiện trên màn kính.
  web(art) {
    box(art, 0, 0, 100, 100, 0, "#f4f3ef");
    box(art, 0, 0, 100, 13, 0, "#dedcd6");
    ["#f0581c", "#b9b8b3", "#b9b8b3"].forEach((fill, i) => disc(art, 7.5 + i * 6, 6.5, 1.9, fill));
    box(art, 28, 3.4, 56, 6.2, 3.1, "#f4f3ef");
    box(art, 8, 24, 60, 8.4, 1.4, INK);
    box(art, 8, 35.6, 44, 8.4, 1.4, INK);
    box(art, 8, 49.5, 50, 2.6, 1.3, "#b1b0ab");
    box(art, 8, 54.6, 42, 2.6, 1.3, "#b1b0ab");
    box(art, 8, 63, 25, 9, 4.5, HOT);
    const glow = art.createLinearGradient(62, 46, 96, 92);
    glow.addColorStop(0, "#f2a06f");
    glow.addColorStop(1, "#6f7fe6");
    art.fillStyle = glow;
    art.beginPath();
    art.roundRect(60, 46, 32, 46, 4);
    art.fill();
    box(art, 8, 82, 46, 10, 2, "#dedcd6");
  },
  app(art) {
    box(art, 0, 0, 100, 100, 0, "#16171b");
  },
  // CRM: ba thanh trượt.
  crm(art, relief) {
    [27, 50, 73].forEach((x) => {
      box(relief, x - 2.6, 27, 5.2, 57, 2.6, at(52));
      box(art, x - 2.3, 27.3, 4.6, 56.4, 2.3, "#141518");
      for (let i = 0; i <= 8; i += 1) box(art, x + 6.4, 29 + i * 6.55, i % 4 ? 2.4 : 4, 0.6, 0.3, i % 4 ? GREY : INK);
    });
    text(art, "CRM", 13, 18, 6.4, INK);
  },
  ai(art, relief) {
    box(relief, 9, 9, 82, 82, 10, at(104));
    text(art, "AI", 50, 97.4, 4.6, "rgba(27,28,31,0)", "center");
  },
  film(art, relief) {
    disc(relief, 50, 51, 41, at(92));
    text(art, "AI FILM", 12, 12.6, 5, INK);
    disc(relief, 88, 11, 2.6, at(90, 255));
    disc(art, 88, 11, 2.3, HOT);
  },
  // Quảng cáo: mặt đồng hồ kim.
  ads(art, relief) {
    box(relief, 10, 24, 80, 58, 9, at(86, 90));
    box(art, 10.6, 24.6, 78.8, 56.8, 8.4, PAPER);
    for (let i = 0; i <= 20; i += 1) {
      const a = (-145 + (i / 20) * 110) * (Math.PI / 180), c = Math.cos(a), s = Math.sin(a), big = i % 5 === 0;
      art.strokeStyle = i >= 15 ? HOT : INK;
      art.lineWidth = big ? 1.3 : 0.6;
      art.beginPath();
      art.moveTo(50 + c * 36, 76 + s * 36);
      art.lineTo(50 + c * (big ? 43 : 40.4), 76 + s * (big ? 43 : 40.4));
      art.stroke();
    }
    text(art, "GROWTH", 50, 56, 4.6, INK, "center");
    text(art, "ADS", 13, 18, 6.4, INK);
  },
  // Bốn mặt bên: chân cắm để khối này ăn vào khối kia.
  side(art, relief) {
    box(relief, 25, 25, 50, 50, 9, at(92));
    box(art, 25.4, 25.4, 49.2, 49.2, 8.6, "#a3a5a5");
    [36, 58].forEach((x) => {
      box(relief, x, 34, 6, 32, 3, at(46));
      box(art, x + 0.2, 34.2, 5.6, 31.6, 2.8, "#1a1b1d");
      for (let i = 0; i < 4; i += 1) disc(art, x + 3, 40 + i * 6.7, 1.3, "#d9b36c");
    });
  },
  back(art, relief) {
    [[13, 13], [87, 13], [13, 87], [87, 87]].forEach(([x, y]) => screw(art, relief, x, y));
    text(art, "StorePublish", 50, 49, 9, INK, "center", 700);
    text(art, "storepublish.space", 50, 57, 4.2, GREY, "center", 500);
  },
  inside(art, relief) {
    box(relief, 8, 8, 84, 84, 11, at(30));
    box(art, 8.4, 8.4, 83.2, 83.2, 10.6, "#1c1d20");
    for (let i = 0; i < 6; i += 1) box(art, 16, 20 + i * 11, 68, 1.2, 0.6, "#2b2c30");
  },
  board(art, relief) {
    box(art, 0, 0, 100, 100, 9, "#15271f");
    const chip = (x: number, y: number, w: number, h: number, words = "") => {
      box(relief, x, y, w, h, 1.4, at(190));
      box(art, x, y, w, h, 1.4, "#101114");
      if (words) text(art, words, x + w / 2, y + h / 2 + 1.7, 4.6, "#c9c9c4", "center");
    };
    art.strokeStyle = "#3d6b54";
    art.lineWidth = 0.7;
    for (let i = 0; i < 9; i += 1) {
      art.beginPath();
      art.moveTo(12 + i * 2.4, 88);
      art.lineTo(12 + i * 2.4, 66 - i * 1.6);
      art.lineTo(34 + i * 2, 50 - i * 1.4);
      art.stroke();
    }
    chip(34, 30, 32, 32, "SP-1");
    chip(12, 13, 17, 9);
    chip(74, 18, 12, 24);
    chip(70, 72, 18, 12);
    for (let i = 0; i < 7; i += 1) {
      box(art, 36 + i * 4.3, 26.6, 2, 3, 0.3, "#d9b36c");
      box(art, 36 + i * 4.3, 62.4, 2, 3, 0.3, "#d9b36c");
    }
    for (let i = 0; i < 6; i += 1) box(art, 40 + i * 5, 78, 2.6, 4.4, 0.5, i % 2 ? "#c7c5bd" : "#8a6a45");
    [[7, 7], [93, 7], [7, 93], [93, 93]].forEach(([x, y]) => disc(art, x, y, 2.4, "#d9b36c"));
  },
  core(art, relief) {
    box(art, 0, 0, 100, 100, 6, "#2a2b2f");
    box(art, 0, 22, 100, 56, 0, HOT);
    text(art, "SP", 50, 60, 30, PAPER, "center", 800);
    box(relief, 0, 20, 100, 2, 0, at(80));
    box(relief, 0, 78, 100, 2, 0, at(80));
  },
  meter() {},
};

/** Vẽ hết các mặt vào hai tấm 4x4 ô. `icons` là icon app thật cho màn điện thoại. */
export function paintFaces(tile: number, icons: CanvasImageSource[]) {
  const sheet = () => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = tile * 4;
    return canvas;
  };
  const art = sheet(), relief = sheet(), a = art.getContext("2d"), r = relief.getContext("2d");
  if (!a || !r) return null;
  r.fillStyle = at(128);
  r.fillRect(0, 0, relief.width, relief.height);
  FACES.forEach((face, i) => {
    for (const g of [a, r]) {
      g.save();
      g.beginPath();
      g.rect((i % 4) * tile, Math.floor(i / 4) * tile, tile, tile);
      g.clip();
      g.translate((i % 4) * tile, Math.floor(i / 4) * tile);
      g.scale(tile / 100, tile / 100);
    }
    DRAW[face](a, r);
    if (face === "app") {
      icons.forEach((icon, k) => {
        const x = 9 + (k % 3) * 29, y = 8 + Math.floor(k / 3) * 21.6;
        a.save();
        a.beginPath();
        a.roundRect(x, y, 24, 16.9, 4);
        a.clip();
        a.drawImage(icon, x, y, 24, 16.9);
        a.restore();
      });
    }
    a.restore();
    r.restore();
  });
  return { art, relief };
}
