import type { Two } from "../../lower/services";

// Video motion graphic mẫu ở khu "Video dựng bằng code" (MotionFilms.tsx). Đổi video: đặt bộ tệp mới vào public/films/motion
// (<tên>.mp4 để phát, <tên>.webp là ảnh chờ) rồi sửa tên ở đây.
// Trình duyệt giữ tệp trong /films rất lâu, nên thay nội dung của tệp đã đưa lên mạng thì phải đổi tên tệp.

export type MotionClip = {
  id: string;
  /** Tên bộ tệp; `wide` là bản ngang 16:9 cho màn hình rộng, không có thì màn hình nào cũng dùng bản dọc. */
  file: string;
  wide?: string;
  /** Có bản tiếng Anh riêng: cùng tên, thêm đuôi "-en". */
  english?: true;
  /** Lần đầu phát từ giây này: đoạn nhiều hình nhất, để khối 3D vừa hiện đã có cái xem. */
  from?: number;
  label: Two;
  note: Two;
};

/** Video đầu danh sách là màn hình lớn đứng giữa, hai video sau là hai cánh mở ra hai bên. */
export const motionClips: MotionClip[] = [
  {
    id: "ads",
    file: "storepublish-doc",
    wide: "storepublish-ngang",
    english: true,
    from: 7.4,
    label: ["Quảng cáo", "Ads"],
    note: ["Giới thiệu sản phẩm, dịch vụ, chương trình khuyến mãi.", "Products, services and promotions."],
  },
  {
    id: "news",
    file: "dua-tin",
    label: ["Đưa tin", "News"],
    note: ["Bản tin ngắn, có giọng đọc và phụ đề.", "Short bulletins with voice-over and captions."],
  },
  {
    id: "learn",
    file: "kien-thuc",
    label: ["Kiến thức", "Explainers"],
    note: ["Mẹo hay, hướng dẫn, điều khó nói bằng hình.", "Tips, how-tos and hard ideas made visual."],
  },
];
