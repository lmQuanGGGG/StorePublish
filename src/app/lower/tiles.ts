import { publishedApps } from "../showcase/data";

// Các thẻ bung ra quanh tiêu đề khu dịch vụ (ServicesStage.tsx): sản phẩm thật đã có trên trang và tên từng nhóm dịch vụ.

export type Spot = readonly [x: number, y: number];

export type Tile = {
  /** icon: vuông. poster: 4:5. film: 2:3. menu: 16:11. photo: 3:2. tag: thẻ chữ. */
  kind: "icon" | "poster" | "film" | "menu" | "photo" | "tag";
  /** Ảnh; với thẻ chữ là số thứ tự nhóm trong services.ts. */
  src: string | number;
  /** Chỗ nằm tính từ tâm, theo % bề rộng và chiều cao khung nhìn, trên màn hình ngang. */
  wide: Spot;
  /** Chỗ nằm trên màn hình dọc; không ghi thì màn hình dọc bỏ thẻ này. */
  tall?: Spot;
  /** Gần (dương) hay xa (âm) người xem, px. */
  depth: number;
};

const app = (name: string) => publishedApps.find((item) => item.name === name)?.icon ?? publishedApps[0].icon;
const poster = (code: string) => `/films/posters/${code}.jpg`;

export const tiles: Tile[] = [
  { kind: "poster", src: poster("F0122"), wide: [-42, -20], tall: [-34, -30], depth: 40 },
  { kind: "icon", src: app("myFPT Next"), wide: [-29, -35.5], tall: [-7, -41], depth: 90 },
  { kind: "menu", src: "/brand/hy-garden-menu-gk.webp", wide: [-13, -36.5], tall: [27, -34], depth: -60 },
  { kind: "tag", src: 0, wide: [3.5, -28], tall: [-12, -22.5], depth: 120 },
  { kind: "film", src: "/films/new/the-ninth-bell.webp", wide: [17.5, -34.5], depth: 10 },
  { kind: "icon", src: app("My VSP"), wide: [30.5, -31], tall: [35, -20], depth: 110 },
  { kind: "poster", src: poster("F0126"), wide: [42.5, -21], depth: 30 },
  { kind: "tag", src: 4, wide: [-28, -17.5], depth: 60 },
  { kind: "icon", src: app("Coco Drama"), wide: [-44.5, 8.5], tall: [-37, 17.5], depth: 130 },
  { kind: "tag", src: 1, wide: [-34, 13], tall: [-15, 21], depth: 20 },
  { kind: "photo", src: "/storepublish-workspace.png", wide: [-36.5, 33.5], tall: [-27, 34.5], depth: -40 },
  { kind: "icon", src: app("FPTS EzTrade"), wide: [-22.5, 27.5], tall: [7, 28.5], depth: 100 },
  { kind: "poster", src: poster("F0063"), wide: [-11, 34], depth: 0 },
  { kind: "tag", src: 3, wide: [1.5, 24.5], depth: 140 },
  { kind: "menu", src: "/brand/tasting-menu-03.webp", wide: [11, 38.5], depth: -30 },
  { kind: "icon", src: app("ZhaoXi"), wide: [24.5, 26.5], tall: [37, 18.5], depth: 80 },
  { kind: "film", src: "/films/new/kiem-hiep-3d-poster.webp", wide: [34.5, 32], tall: [29, 35.5], depth: 40 },
  { kind: "tag", src: 7, wide: [41, 8], depth: 100 },
  { kind: "icon", src: app("lightbase.space"), wide: [45, 24.5], depth: 60 },
];
