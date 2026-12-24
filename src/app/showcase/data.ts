// Dữ liệu khu "Ứng dụng đã phát hành" và "Phim AI", chép từ portfolio-quang/src/app/data.ts.
// Sửa ở đây khi có app/phim mới (nhớ cập nhật cả bên portfolio nếu muốn hai trang giống nhau).

// Ứng dụng đã phát hành (link tra từ App Store và Google Play ngày 2026-12-12).
export type PublishedApp = {
  name: string;
  publisher: string;
  desc: string;
  icon: string;
  appStore?: string;
  googlePlay?: string;
  /** Trang web, dùng cho sản phẩm web/công cụ thay cho link store. */
  web?: string;
  /** Màu nền của khu Ứng dụng khi thẻ này quay ra giữa, và màu cạnh icon ở đầu trang. Đủ đậm để chữ trắng đọc được. */
  tint: string;
  /** Nhãn vai trò, ví dụ "MINI APP" khi chỉ làm mini app chạy trong siêu ứng dụng. */
  badge?: string;
};

export const publishedApps: PublishedApp[] = [
  {
    name: "myFPT Next",
    tint: "#e2431a",
    publisher: "FPT Corporation",
    desc: "Phát triển Mini App chạy trong siêu ứng dụng của Tập đoàn FPT|||Built Mini Apps that run inside FPT Corporation's super app",
    icon: "https://is1-ssl.mzstatic.com/image/thumb/Purple211/v4/cb/c3/f3/cbc3f355-3f7d-04bd-77d6-68031d156033/AppIcon-0-0-1x_U007emarketing-0-11-0-85-220.png/256x256bb.jpg",
    appStore: "https://apps.apple.com/vn/app/id6736350324",
    badge: "MINI APP",
  },
  {
    name: "My VSP",
    tint: "#bf2430",
    publisher: "FPT IS - Vietsovpetro",
    desc: "Phát triển Mini App check-in và kiểm soát ra vào trong siêu ứng dụng của Vietsovpetro|||Built check-in and access-control Mini Apps inside Vietsovpetro's super app",
    icon: "https://is1-ssl.mzstatic.com/image/thumb/Purple221/v4/76/24/e8/7624e8b8-459d-827b-ad4e-08463f02b348/AppIcon-0-0-1x_U007epad-0-11-0-85-220.png/256x256bb.jpg",
    appStore: "https://apps.apple.com/vn/app/id6755752998",
    googlePlay: "https://play.google.com/store/apps/details?id=com.fis.mac.myvsp",
    badge: "MINI APP",
  },
  {
    name: "lightbase.space",
    tint: "#d4601f",
    publisher: "FPT IS",
    desc: "Nền tảng tập trung để doanh nghiệp triển khai và quản lý Super App, Mini App|||Centralized platform for businesses to deploy and manage Super Apps and Mini Apps",
    icon: "https://is1-ssl.mzstatic.com/image/thumb/Purple211/v4/ce/68/e0/ce68e022-0bb9-c436-ab8f-822b1ec4bc21/AppIcon-0-0-1x_U007ephone-0-1-85-220.jpeg/256x256bb.jpg",
    appStore: "https://apps.apple.com/vn/app/id6758605937",
  },
  {
    name: "FPTS EzTrade",
    tint: "#0f9a47",
    publisher: "FPT Securities",
    desc: "Giao dịch chứng khoán trên di động cho khách hàng FPTS|||Mobile stock trading for FPTS customers",
    icon: "https://is1-ssl.mzstatic.com/image/thumb/Purple221/v4/8c/31/40/8c31400f-b1a3-e4df-f6c7-fb9ec01f4c05/AppIcon-0-0-1x_U007emarketing-0-11-0-85-220.png/256x256bb.jpg",
    appStore: "https://apps.apple.com/vn/app/id6737305302",
    googlePlay: "https://play.google.com/store/apps/details?id=com.fpts.eztrade",
  },
  {
    name: "ZhaoXi",
    tint: "#0c5660",
    publisher: "Trieu Hy Media",
    desc: "Đặt món và đặt dịch vụ tại Đà Nẵng cho người Việt và du khách|||Food and service ordering in Da Nang for locals and visitors",
    icon: "https://is1-ssl.mzstatic.com/image/thumb/Purple221/v4/bc/be/0d/bcbe0d14-4f34-b79e-fa75-669b25eacd55/AppIcon-0-0-1x_U007epad-0-1-85-220.png/256x256bb.jpg",
    appStore: "https://apps.apple.com/vn/app/id6832430017",
    googlePlay: "https://play.google.com/store/apps/details?id=vn.zhaoxi.app",
  },
  {
    name: "ZhaoXi Partner",
    tint: "#23507a",
    publisher: "Trieu Hy Media",
    desc: "Cửa hàng đối tác quản lý toàn bộ đơn ZhaoXi tại một nơi|||Lets partner stores manage every ZhaoXi order in one place",
    icon: "https://is1-ssl.mzstatic.com/image/thumb/Purple211/v4/bb/8b/04/bb8b0449-bd20-6f4d-afd5-92ef33fc9d8f/AppIcon-0-0-1x_U007epad-0-1-85-220.png/256x256bb.jpg",
    appStore: "https://apps.apple.com/vn/app/id6815668764",
    googlePlay: "https://play.google.com/store/apps/details?id=vn.zhaoxi.partner",
  },
  {
    name: "Coco Drama",
    tint: "#e87414",
    publisher: "Trieu Hy Media",
    desc: "Nền tảng xem phim ngắn nhiều tập, nhịp nhanh|||Fast-paced short drama streaming platform",
    icon: "https://is1-ssl.mzstatic.com/image/thumb/Purple221/v4/00/a2/36/00a2360f-985d-6b62-a6a7-e8b0cd1a938a/AppIcon-0-0-1x_U007emarketing-0-6-0-85-220.png/256x256bb.jpg",
    appStore: "https://apps.apple.com/vn/app/id6794604033",
    googlePlay: "https://play.google.com/store/apps/details?id=com.cocodrama.shorts.www",
  },
  {
    name: "NearU Secret",
    tint: "#c91c66",
    publisher: "Trieu Hy Media",
    desc: "Mạng xã hội kết nối người dùng ở gần, đề cao quyền riêng tư (18+)|||Privacy-first social app for meeting people nearby (18+)",
    icon: "https://is1-ssl.mzstatic.com/image/thumb/Purple211/v4/ae/73/7b/ae737bfb-44b9-3f89-3cce-7ced903bb102/AppIcon-0-0-1x_U007ephone-0-1-85-220.png/256x256bb.jpg",
    appStore: "https://apps.apple.com/vn/app/id6805190489",
  },
  {
    name: "WeGo - An Toàn Về Nhà",
    tint: "#1467c6",
    publisher: "VIAGO",
    desc: "Đặt tài xế lái hộ để về nhà an toàn bằng chính xe của bạn|||Book a designated driver to get home safely in your own car",
    icon: "https://is1-ssl.mzstatic.com/image/thumb/Purple221/v4/85/c3/a0/85c3a09c-5320-58ee-5ce2-6d3dfddfb770/AppIcon-0-0-1x_U007epad-0-1-85-220.png/256x256bb.jpg",
    appStore: "https://apps.apple.com/vn/app/id6841406153",
  },
  {
    name: "WeGo - Tài xế",
    tint: "#0e4c9c",
    publisher: "VIAGO",
    desc: "Ứng dụng cho đối tác tài xế lái hộ của WeGo|||App for WeGo's designated-driver partners",
    icon: "https://is1-ssl.mzstatic.com/image/thumb/Purple211/v4/77/75/80/777580df-c0e8-96e5-5393-5e6b001923a1/AppIcon-0-0-1x_U007epad-0-1-85-220.png/256x256bb.jpg",
    appStore: "https://apps.apple.com/vn/app/id6841406602",
  },
  {
    name: "Hoantien24H",
    tint: "#5f8a35",
    publisher: "Tien Dung Nguyen",
    desc: "Mua sắm trên các sàn quen thuộc và nhận hoàn tiền thật|||Shop on familiar marketplaces and get real cashback",
    icon: "https://is1-ssl.mzstatic.com/image/thumb/Purple211/v4/1a/9f/4d/1a9f4de0-e6ab-3d39-7610-471404499df8/AppIcon-0-0-1x_U007emarketing-0-6-0-85-220.png/256x256bb.jpg",
    appStore: "https://apps.apple.com/vn/app/id6788981207",
    googlePlay: "https://play.google.com/store/apps/details?id=vn.hoantien24h.app",
  },
  {
    name: "Quada English",
    tint: "#ec4a2a",
    publisher: "Nguyen Van Lon",
    desc: "Học tiếng Anh lớp 10-12 và luyện thi THPT theo lộ trình rõ ràng|||English for grades 10-12 and national exam prep with a clear study path",
    icon: "https://is1-ssl.mzstatic.com/image/thumb/Purple221/v4/16/af/bf/16afbf9d-c667-04f9-25a6-22904fd2ca47/AppIcon-0-0-1x_U007ephone-0-1-85-220.png/256x256bb.jpg",
    appStore: "https://apps.apple.com/vn/app/id6799608289",
    googlePlay: "https://play.google.com/store/apps/details?id=com.quada",
  },
  {
    name: "MilkManager",
    tint: "#1a7a66",
    publisher: "La Anh Thai Nguyen",
    desc: "Quản lý giao nhận sữa tại trạm: hồ sơ hộ dân, khách hàng và sổ giao nhận|||Milk collection management for stations: farmer, customer and delivery records",
    icon: "https://is1-ssl.mzstatic.com/image/thumb/Purple211/v4/05/c2/bf/05c2bff1-26b8-a033-2f45-38b349b95dd6/AppIcon-0-0-1x_U007epad-0-1-85-220.png/256x256bb.jpg",
    appStore: "https://apps.apple.com/vn/app/id6818057128",
  },
];

// Sản phẩm web và công cụ đang chạy.
export type PublishedWeb = {
  name: string;
  /** Như PublishedApp.tint. */
  tint: string;
  publisher: string;
  desc: string;
  /** Logo đặt trong public/apps/. */
  icon: string;
  /** Logo có cả chữ, nằm ngang: đặt trên tấm bảng trắng thay cho ô vuông. */
  wide?: boolean;
  /** Bỏ trống với công cụ chỉ chạy nội bộ. */
  url?: string;
  badge: "WEB" | "TOOL";
};

export const publishedWebs: PublishedWeb[] = [
  {
    name: "Triệu Hỷ Media",
    tint: "#a65f2c",
    publisher: "trieuhymedia.net",
    desc: "Website công ty đa ngôn ngữ (VI, EN, ZH) cùng cổng tài liệu nội bộ|||Multilingual company website (VI, EN, ZH) with an internal document portal",
    url: "https://trieuhymedia.net/vi",
    icon: "/apps/trieu-hy-media.png",
    wide: true,
    badge: "WEB",
  },
  {
    name: "AutoFarm",
    tint: "#4d7a10",
    publisher: "autofarm.space",
    desc: "Công cụ tự động hoá với 13 workflow chạy trên trình duyệt|||Automation tool running 13 browser workflows",
    url: "https://www.autofarm.space/",
    icon: "/apps/autofarm.png",
    badge: "WEB",
  },
  {
    name: "CoCine",
    tint: "#46506a",
    publisher: "cocine.net",
    desc: "Công cụ làm phim AI: kịch bản, phân cảnh và dựng video|||AI filmmaking tool: script, storyboard and video generation",
    url: "https://cocine.net/",
    icon: "/apps/cocine-mark.png",
    badge: "WEB",
  },
  {
    name: "CoCine Audio",
    tint: "#7d5fd0",
    publisher: "cocine.trieuhymedia.net",
    desc: "Công cụ lồng tiếng và tạo giọng đọc tiếng Việt cho phim AI|||Vietnamese voice-over and narration tool for AI films",
    icon: "/apps/cocine-audio-logo.png",
    url: "https://cocine.trieuhymedia.net/",
    badge: "TOOL",
  },
];

// Phim AI và thiết kế (phần "Phim AI & Thiết kế"). Muốn đổi phim: sửa danh sách dưới,
// đặt video lên máy chủ phim (FILMS_URL trong reel/FilmReel.tsx) ở <mã>/tap-<n>.mp4, poster vào public/films/posters/<mã>.jpg,
// và dải khung hình in trên cuộn phim vào public/films/reel/<mã>.webp (chỗ của từng khung ghi ở reel/frames.json, cùng thứ tự với danh sách dưới).
export type AiFilm = {
  code: string;
  title: string;
  /** Tên tiếng Anh. */
  titleEn: string;
  genre: string;
  /** Thời lượng từng tập xem thử, tính bằng giây. */
  episodes: { number: number; seconds: number }[];
  /** Khung hình của video: dọc 9:16 hay ngang 16:9. */
  orientation: "portrait" | "landscape";
};

// Phim đầu danh sách là phim tự phát khi cuộn tới khu Phim AI.
export const aiFilms: AiFilm[] = [
  { code: "F0123", title: "Mỹ thực gia dị giới", titleEn: "The Otherworld Gourmet", genre: "Xuyên không, ẩm thực, hoạt hình|||Isekai, cuisine, animation", episodes: [{ number: 1, seconds: 198 }, { number: 2, seconds: 45 }], orientation: "landscape" },
  { code: "F0126", title: "Cuồng triều chiến giáp", titleEn: "Mecha Uprising", genre: "Khoa học viễn tưởng, chiến giáp|||Sci-fi, mecha", episodes: [{ number: 1, seconds: 210 }, { number: 2, seconds: 103 }], orientation: "portrait" },
  { code: "F0122", title: "Trọng sinh: Lấy thiên hạ làm sính lễ", titleEn: "Reborn: The Empire as My Dowry", genre: "Cổ trang, trọng sinh, báo thù|||Period drama, rebirth, revenge", episodes: [{ number: 1, seconds: 107 }, { number: 2, seconds: 144 }], orientation: "portrait" },
  { code: "F0063", title: "Tiểu thư thật trở thành sứ giả", titleEn: "The Real Heiress Becomes an Envoy", genre: "Trả thù, lật ngược|||Revenge, reversal", episodes: [{ number: 1, seconds: 113 }, { number: 2, seconds: 87 }], orientation: "portrait" },
];

/** Poster phim đã thiết kế (public/films/posters/). */
export const filmPosters = ["F0122", "F0123", "F0126", "F0063", "F0025", "F0028", "F0034", "F0061", "F0075", "F0083", "F0100", "F0129"];

/** Phim mới làm, mới có poster và đoạn ngắn không tiếng (public/films/new/<mã>.webp và <mã>.mp4). Chữ viết dạng "vi|||en". */
export type NewFilm = {
  code: string;
  title: string;
  /** Câu in trên poster. */
  line?: string;
  note: string;
  /** Tệp poster dọc 2:3 trong public/films/new/. */
  poster: string;
  /** Tệp phim xem thử trong public/films/new/ (kèm ảnh khung đầu cùng tên đuôi .webp); để trống là mới có poster. Thay phim thì đặt tên tệp mới, vì trình duyệt giữ bản cũ 30 ngày. */
  film?: string;
};

// Hai phim có tệp xem thử được chiếu trong cảnh 3D ở khu Phim mới; thứ tự và mốc chiếu nằm ở newfilms/reel.ts (HOLDS).
export const newFilms: NewFilm[] = [
  { code: "kiem-hiep-3d", title: "Phim kiếm hiệp 3D|||3D wuxia film", note: "Chưa đặt tên, 1 phút 14|||Untitled, 1 min 14", poster: "kiem-hiep-3d-poster", film: "kiem-hiep-3d-phim" },
  { code: "the-ninth-bell", title: "The Ninth Bell", line: "Mỗi khi chuông reo, lại có người biến mất|||When it rings, someone disappears", note: "2 phút đầu của tập 1|||First 2 minutes of episode 1", poster: "the-ninth-bell", film: "the-ninth-bell-tap-1" },
  { code: "borrowed-days", title: "Borrowed Days", line: "Mỗi ngày tôi sống, anh là người trả giá|||Every day I live, he pays for", note: "Mới có poster|||Poster only for now", poster: "borrowed-days" },
];

export type BrandWork = {
  name: string;
  desc: string;
  /** Logo hoặc ảnh đại diện (vuông). */
  image?: string;
  /** Ấn phẩm đã thiết kế (ảnh ngang), hiện thành xấp xoè 3D. */
  gallery?: { src: string; label: string }[];
};

export const brandWorks: BrandWork[] = [
  {
    name: "HỶ GARDEN",
    desc: "Coffee & Workspace tại Đà Nẵng: bộ menu A3 40 món ba ngôn ngữ Việt, Anh, Trung|||Coffee & workspace in Da Nang: A3 menu set, 40 drinks in Vietnamese, English and Chinese",
    gallery: [
      { src: "/brand/hy-garden-menu-a3.webp", label: "Menu A–F - Tiếng Việt|||Menu A–F - Vietnamese" },
      { src: "/brand/hy-garden-menu-gk.webp", label: "Menu G–K - Tiếng Việt|||Menu G–K - Vietnamese" },
      { src: "/brand/hy-garden-menu-en.webp", label: "Menu A–F - English|||Menu A–F - English" },
    ],
  },
  {
    name: "TASTING",
    desc: "Chinese fusion, fast & fresh: hệ 3 menu A3 ngang cho burger, combo và chamagudao|||Chinese fusion, fast & fresh: three landscape A3 menus for burgers, combos and chamagudao",
    gallery: [
      { src: "/brand/tasting-menu-01.webp", label: "Menu 01 - Burger, snack, gà đặc biệt|||Menu 01 - Burgers, snacks, signature chicken" },
      { src: "/brand/tasting-menu-02.webp", label: "Menu 02 - Combo tiết kiệm|||Menu 02 - Value combos" },
      { src: "/brand/tasting-menu-03.webp", label: "Menu 03 - Chamagudao|||Menu 03 - Chamagudao" },
    ],
  },
];
