import type { Two } from "../lower/services";
import type { Kind } from "./kinds";

// Nội dung bốn gói phát hành và bốn dịch vụ phát triển. Đổi giá, đổi chữ thì sửa ở đây.

export type Pack = {
  id: string;
  name: Two;
  sub: Two;
  price: Two;
  /** Giá gốc, gạch ngang. */
  was?: Two;
  badge?: Two;
  gets: Two[];
  /** Phần gói này không gồm. */
  lacks?: Two[];
  /** Cụm khối của gói, từ trái sang phải; khối `top` đứng chồng lên trên. */
  blocks: Kind[];
  top?: Kind;
};

/** Dòng gói tương ứng trong bảng tính phí. */
export type Choice = { type: string; price: number; name: string };

export const PACKS: (Pack & { choice: Choice })[] = [
  {
    id: "android",
    name: ["Android", "Android"],
    sub: ["Basic", "Basic"],
    price: ["1.8M", "$75"],
    was: ["2.0M", "$83"],
    gets: [["Build file .aab", "Build .aab file"], ["Kiểm tra cấu hình", "Check configuration"], ["Upload Google Play", "Upload to Google Play"]],
    blocks: ["android"],
    choice: { type: "android", price: 1800000, name: "Basic Android" },
  },
  {
    id: "ios",
    name: ["iOS", "iOS"],
    sub: ["Basic", "Basic"],
    price: ["2.5M", "$104"],
    was: ["3.0M", "$125"],
    gets: [["Build file .ipa", "Build .ipa file"], ["Cấu hình Profile", "Profile configuration"], ["Upload App Store", "Upload to App Store"]],
    blocks: ["ios"],
    choice: { type: "ios", price: 2500000, name: "Basic iOS" },
  },
  {
    id: "combo",
    name: ["Combo", "Combo"],
    sub: ["Dual Store", "Dual Store"],
    price: ["4.0M", "$166"],
    was: ["5.5M", "$229"],
    badge: ["Phổ biến", "Popular"],
    gets: [["Quyền lợi Android + iOS", "Android + iOS benefits"], ["Tối ưu Store Listing", "ASO Optimization"], ["Hỗ trợ lỗi submit", "Submission error support"]],
    blocks: ["android", "ios"],
    choice: { type: "combo", price: 4000000, name: "Combo Dual Store" },
  },
  {
    id: "pro",
    name: ["Pro", "Pro"],
    sub: ["Full Support", "Full Support"],
    price: ["6.5M", "$270"],
    was: ["8.5M", "$354"],
    gets: [["App có Login, Social", "App with Login, Social"], ["Soát lỗi chuyên sâu", "Deep bug inspection"], ["Bao xử lý reject 3 vòng", "Covers up to 3 rejections"]],
    lacks: [["Không bao gồm bảo trì 1 tháng", "Does not include 1-month maintenance"]],
    blocks: ["android", "ios"],
    top: "care",
    choice: { type: "pro", price: 6500000, name: "Pro Full Support" },
  },
];

export const BUILDS: (Pack & { tab: string | null })[] = [
  {
    id: "web",
    name: ["Website", "Web App"],
    sub: ["Thiết kế hiện đại", "Modern Design"],
    price: ["Từ 2.5M", "$104 – $229"],
    gets: [["Landing Page Bán Hàng", "Landing Page"], ["Web Doanh Nghiệp (SEO)", "Corporate Web (SEO)"], ["Web Thương Mại Điện Tử", "E-commerce Web"]],
    blocks: ["web"],
    tab: null,
  },
  {
    id: "app",
    name: ["Mobile App", "Mobile App"],
    sub: ["iOS & Android", "iOS & Android"],
    price: ["Từ 20.0M", "$833 – $1,458"],
    gets: [["App Bán Hàng/Booking", "Shopping/Booking App"], ["App Mạng Xã Hội/Ví", "Social/Wallet App"], ["App Quản Trị Nội Bộ", "Enterprise Mgmt App"]],
    blocks: ["app"],
    tab: null,
  },
  {
    id: "crm",
    name: ["CRM", "CRM"],
    sub: ["Hệ thống Quản trị", "Management System"],
    price: ["Từ 15.0M", "$625 – $1,041"],
    badge: ["Doanh nghiệp", "Enterprise"],
    gets: [["CRM Quản Lý Bán Hàng", "Sales CRM"], ["ERP Mini Đa Nền Tảng", "Multi-platform Mini ERP"], ["Bảo mật & Phân quyền đa cấp", "Security & Multi-level roles"]],
    blocks: ["crm"],
    tab: null,
  },
  {
    id: "ai",
    name: ["Giải pháp AI", "AI Solutions"],
    sub: ["Cho doanh nghiệp & tổ chức", "For businesses & organizations"],
    price: ["Từ 20.0M", "$833"],
    gets: [["Khảo sát & tư vấn ứng dụng AI", "AI use-case assessment"], ["Tự động hóa quy trình vận hành", "Operations automation"], ["Tích hợp AI vào hệ thống hiện có", "AI integration with existing systems"]],
    blocks: ["ai"],
    tab: "ai",
  },
];
