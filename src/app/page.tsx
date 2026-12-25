"use client";

import { useState, useEffect, type CSSProperties } from "react";
import Image from "next/image";
import {
  Smartphone,
  Check,
  Plus,
  Copy,
  MessageSquare,
  Menu,
  X,
  Mail
} from "lucide-react";
import { translations } from "./translations";
import HeroStage from "./stage/HeroStage";
import Finale from "./lower/Finale";
import LowerMotion from "./lower/LowerMotion";
import RollingNumber from "./lower/RollingNumber";
import ServicesStage from "./lower/ServicesStage";
import Builds from "./quote/Builds";
import CalcStage from "./quote/CalcStage";
import Dial from "./quote/Dial";
import type { Kind } from "./quote/kinds";
import Machine from "./quote/Machine";
import OptionRow from "./quote/OptionRow";
import Packages from "./quote/Packages";
import ServiceTiles from "./quote/ServiceTiles";
import SectionTitle from "./SectionTitle";
import Showcase from "./showcase/Showcase";
import SmoothScroll, { scrollToSection } from "./SmoothScroll";

export default function Home() {
  const [lang, setLang] = useState<'vi' | 'en'>('vi');
  const t = translations[lang];
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('platform');
  const [basePrice, setBasePrice] = useState(1800000);
  const [baseName, setBaseName] = useState("Basic Android");
  const [baseType, setBaseType] = useState("android");
  const [devAccountIncluded, setDevAccountIncluded] = useState(false);
  const [devAccount, setDevAccount] = useState({
    platform: "android",
    accountType: "individual",
    hasDuns: "no",
    hasBusinessWebsite: "no",
    hasBusinessEmail: "no",
  });
  const [multiplier, setMultiplier] = useState(1.0);
  const [multiplierMode, setMultiplierMode] = useState<'student'|'freelancer'|'agency'|'custom'>('student');

  const [devServices, setDevServices] = useState({
    'web-landing': { category: 'web', selected: false, price: 2500000, fakePrice: "5.500.000 ₫", name: "Landing Page Bán Hàng", enName: "Sales Landing Page", desc: "1 trang, tối ưu chuyển đổi, UX/UI cơ bản", enDesc: "1 page, conversion optimized, basic UX/UI" },
    'web-company': { category: 'web', selected: false, price: 7000000, fakePrice: "12.000.000 ₫", name: "Web Doanh Nghiệp", enName: "Corporate Website", desc: "Tối đa 5 trang, chuẩn SEO, có Admin cơ bản", enDesc: "Up to 5 pages, SEO standard, basic Admin" },
    'web-ecommerce': { category: 'web', selected: false, price: 18000000, fakePrice: "25.000.000 ₫", name: "Web Thương Mại Điện Tử", enName: "E-commerce Website", desc: "Giỏ hàng, thanh toán online, quản lý kho", enDesc: "Shopping cart, online payment, inventory management" },
    'web-custom': { category: 'web', selected: false, price: 30000000, fakePrice: "50.000.000 ₫", name: "Web Hệ Thống Custom", enName: "Custom Web System", desc: "Code tay hoàn toàn theo yêu cầu đặc thù", enDesc: "Fully custom coded based on specific requirements" },
    'app-basic': { category: 'app', selected: false, price: 20000000, fakePrice: "35.000.000 ₫", name: "App Bán Hàng/Booking Cơ Bản", enName: "Basic Sales/Booking App", desc: "Flutter/React Native, Android & iOS", enDesc: "Flutter/React Native, Android & iOS" },
    'app-social': { category: 'app', selected: false, price: 40000000, fakePrice: "60.000.000 ₫", name: "App Mạng Xã Hội/Ví Điện Tử", enName: "Social/Wallet App", desc: "Real-time chat, payment gateway, bảo mật cao", enDesc: "Real-time chat, payment gateway, high security" },
    'app-enterprise': { category: 'app', selected: false, price: 30000000, fakePrice: "45.000.000 ₫", name: "App Quản Trị Nội Bộ", enName: "Internal Management App", desc: "Kết nối API nội bộ, quản lý nhân sự/dự án", enDesc: "Internal API integration, HR/project management" },
    'crm-sales': { category: 'crm', selected: false, price: 15000000, fakePrice: "25.000.000 ₫", name: "CRM Quản Lý Bán Hàng", enName: "Sales Management CRM", desc: "Quản lý lead, khách hàng, báo cáo doanh thu", enDesc: "Lead & customer management, revenue reports" },
    'crm-full': { category: 'crm', selected: false, price: 35000000, fakePrice: "70.000.000 ₫", name: "ERP Mini Đa Nền Tảng", enName: "Multi-platform Mini ERP", desc: "Tích hợp Web + App, quản lý kho/vận chuyển/nhân sự", enDesc: "Web + App integration, inventory/shipping/HR management" },
    'ai-enterprise': { category: 'ai', selected: false, price: 20000000, fakePrice: "35.000.000 ₫", name: "Tư vấn & Triển khai AI Doanh nghiệp", enName: "Enterprise AI Consulting & Implementation", desc: "Khảo sát nghiệp vụ, xây dựng lộ trình và triển khai AI vào quy trình vận hành", enDesc: "Process assessment, AI roadmap, and implementation for operations" },
    'ads-starter': { category: 'ads', selected: false, price: 2490000, fakePrice: "", name: "App Growth & Ads – Starter", enName: "App Growth & Ads – Starter", desc: "Meta Ads hoặc TikTok Ads, tối đa 3 campaign; phù hợp app mới ra mắt", enDesc: "Meta Ads or TikTok Ads, up to 3 campaigns; ideal for new app launches" },
    'ads-growth': { category: 'ads', selected: false, price: 4490000, fakePrice: "", name: "App Growth & Ads – Growth", enName: "App Growth & Ads – Growth", desc: "Meta Ads + TikTok Ads, retargeting, 6 creative/video ads mỗi tháng", enDesc: "Meta Ads + TikTok Ads, retargeting, and 6 creative/video ads per month" },
    'ads-scale': { category: 'ads', selected: false, price: 7900000, fakePrice: "", name: "App Growth & Ads – Scale", enName: "App Growth & Ads – Scale", desc: "Chiến lược user acquisition, scale campaign, 10–15 creative/video ads mỗi tháng", enDesc: "User acquisition strategy, campaign scaling, and 10–15 creative/video ads per month" },
    'ads-setup': { category: 'ads', selected: false, price: 1490000, fakePrice: "", name: "App Growth & Ads – Setup Only", enName: "App Growth & Ads – Setup Only", desc: "Thiết lập Meta Ads, TikTok Ads, tracking và bàn giao cấu hình", enDesc: "Meta Ads, TikTok Ads, tracking setup, and configuration handover" },
    'ads-growth-quarter': { category: 'ads', selected: false, price: 11900000, fakePrice: "", name: "App Growth & Ads – Growth 3 Tháng", enName: "App Growth & Ads – Growth 3 Months", desc: "Gói Growth 3 tháng, tiết kiệm 1.570.000đ", enDesc: "3-month Growth package, saving $65" },
    'ads-scale-quarter': { category: 'ads', selected: false, price: 21900000, fakePrice: "", name: "App Growth & Ads – Scale 3 Tháng", enName: "App Growth & Ads – Scale 3 Months", desc: "Gói Scale 3 tháng, tiết kiệm 1.800.000đ", enDesc: "3-month Scale package, saving $75" },
    'film-script': { category: 'film', selected: false, price: 2500000, fakePrice: "3.500.000 ₫", name: "Kịch bản & Phân cảnh AI", enName: "AI Script & Storyboard", desc: "Logline, kịch bản, shot list, storyboard và bảng tạo hình nhân vật", enDesc: "Logline, script, shot list, storyboard and character sheets" },
    'film-tvc': { category: 'film', selected: false, price: 4500000, fakePrice: "6.500.000 ₫", name: "TVC / Video Quảng Cáo AI (15–60 giây)", enName: "AI Ad Spot (15–60 seconds)", desc: "Kịch bản, tạo hình sản phẩm/nhân vật, dựng, nhạc nền, chữ và logo", enDesc: "Script, product/character visuals, edit, music, titles and logo" },
    'film-episode': { category: 'film', selected: false, price: 7500000, fakePrice: "10.000.000 ₫", name: "Phim Ngắn AI Kể Chuyện (1 tập, 2–3 phút)", enName: "AI Short Film (1 episode, 2–3 min)", desc: "Trọn gói kịch bản, nhân vật nhất quán, dựng, lồng tiếng tiếng Việt", enDesc: "Full package: script, consistent characters, edit, Vietnamese voice-over" },
    'film-mv': { category: 'film', selected: false, price: 9000000, fakePrice: "13.000.000 ₫", name: "MV / Video Âm Nhạc AI (3–4 phút)", enName: "AI Music Video (3–4 min)", desc: "Phân cảnh theo nhạc, dựng khớp nhịp, hiệu ứng và chỉnh màu", enDesc: "Beat-matched storyboard and edit, effects and color grading" },
    'film-series': { category: 'film', selected: false, price: 45000000, fakePrice: "65.000.000 ₫", name: "Short Drama AI – Trọn Gói 10 Tập", enName: "AI Short Drama – 10-Episode Package", desc: "10 tập 1–2 phút, khung dọc 9:16, kịch bản phân tập, poster và lồng tiếng", enDesc: "10 episodes of 1–2 min, vertical 9:16, episode scripts, poster and voice-over" }
  });

  const [addons, setAddons] = useState({
    // Platform
    listing: { categories: ['platform'], selected: false, price: 1500000, fakePrice: "2.000.000 ₫", name: "Tối ưu Store Listing", enName: "Store Listing Optimization" },
    reject: { categories: ['platform'], selected: false, price: 1000000, fakePrice: "1.500.000 ₫", name: "Hỗ trợ gỡ Reject", enName: "App Rejection Support" },
    androidTester600: { categories: ['platform'], selected: false, price: 600000, fakePrice: "800.000 ₫", name: "Cung cấp 20 Tester (14 ngày) – Gói 600K", enName: "Provide 20 Testers (14 days) – 600K Plan" },
    androidTester800: { categories: ['platform'], selected: false, price: 800000, fakePrice: "1.000.000 ₫", name: "Cung cấp 20 Tester (14 ngày) – Gói 800K", enName: "Provide 20 Testers (14 days) – 800K Plan" },
    maintenance: { categories: ['platform'], selected: false, price: 1500000, fakePrice: "2.000.000 ₫", name: "Bảo trì 1 tháng", enName: "1-Month Maintenance" },
    // Web & CRM Common
    cloudHosting: { categories: ['web', 'crm'], selected: false, price: 3850000, fakePrice: "5.000.000 ₫", name: "Hạ tầng Cloud Hosting Tốc Độ Cao (1 Năm)", enName: "High-Speed Cloud Hosting (1 Year)", desc: "Băng thông rộng, lưu trữ mã nguồn Website, CRM, tự động backup dữ liệu", enDesc: "Broadband, source code storage for Web/CRM, automated data backups" },
    vietnamDomain: { categories: ['web', 'crm'], selected: false, price: 900000, fakePrice: "1.200.000 ₫", name: "Tên miền Việt Nam (.vn) 1 Năm", enName: "Vietnam Domain (.vn) 1 Year", desc: "Hỗ trợ trỏ DNS, cài đặt cấu hình chứng chỉ bảo mật SSL miễn phí", enDesc: "DNS setup support, free SSL certificate installation" },
    // Web Only
    webSEO: { categories: ['web'], selected: false, price: 2000000, fakePrice: "3.000.000 ₫", name: "Tối ưu SEO Onpage", enName: "On-page SEO Optimization" },
    webMaintenance: { categories: ['web'], selected: false, price: 1000000, fakePrice: "1.500.000 ₫", name: "Bảo trì & Cập nhật nội dung (1 tháng)", enName: "Content Update & Maintenance (1 month)" },
    // App
    appPush: { categories: ['app'], selected: false, price: 2000000, fakePrice: "3.000.000 ₫", name: "Tích hợp Push Notification", enName: "Push Notification Integration" },
    appMaintenance: { categories: ['app'], selected: false, price: 2000000, fakePrice: "3.000.000 ₫", name: "Bảo trì App (1 tháng)", enName: "App Maintenance (1 month)" },
    // CRM Only
    crmTraining: { categories: ['crm'], selected: false, price: 2000000, fakePrice: "3.000.000 ₫", name: "Đào tạo sử dụng tận nơi", enName: "On-site Training" },
    crmMaintenance: { categories: ['crm'], selected: false, price: 3000000, fakePrice: "5.000.000 ₫", name: "Bảo trì hệ thống (1 tháng)", enName: "System Maintenance (1 month)" },
    // AI Film
    filmVoice: { categories: ['film'], selected: false, price: 800000, fakePrice: "1.200.000 ₫", name: "Lồng tiếng / Thuyết minh tiếng Việt (mỗi 5 phút)", enName: "Vietnamese Voice-over / Narration (per 5 min)", desc: "Giọng đọc AI tự nhiên, nhiều vai, khớp khẩu hình cơ bản", enDesc: "Natural AI voices, multiple roles, basic lip-sync" },
    filmPoster: { categories: ['film'], selected: false, price: 800000, fakePrice: "1.200.000 ₫", name: "Thiết kế Poster phim / Key visual", enName: "Film Poster / Key Visual Design", desc: "1 mẫu poster dọc + bản ngang cho thumbnail", enDesc: "1 vertical poster plus a landscape thumbnail version" },
    filmSubtitle: { categories: ['film'], selected: false, price: 600000, fakePrice: "900.000 ₫", name: "Phụ đề song ngữ (Việt – Anh/Trung)", enName: "Bilingual Subtitles (VI – EN/ZH)", desc: "Phụ đề cứng hoặc file .srt", enDesc: "Burned-in subtitles or .srt file" },
    filmRatio: { categories: ['film'], selected: false, price: 1000000, fakePrice: "1.500.000 ₫", name: "Thêm bản dựng tỉ lệ khác (9:16 / 16:9)", enName: "Extra Aspect-ratio Cut (9:16 / 16:9)", desc: "Dựng lại cho TikTok, Reels, YouTube", enDesc: "Re-cut for TikTok, Reels and YouTube" },
    filmRevision: { categories: ['film'], selected: false, price: 700000, fakePrice: "1.000.000 ₫", name: "Thêm 1 vòng chỉnh sửa", enName: "One Extra Revision Round", desc: "Ngoài 2 vòng chỉnh sửa đã gồm trong gói", enDesc: "Beyond the 2 revision rounds included" }
  });

  // Hardcoded profile info - Edit this directly in the code
  const profile = {
    name: "Lê Minh Quang",
    phone: "0387412607",
    zalo: "https://zalo.me/0387412607",
    email: "lmquang.devops@gmail.com",
    bank: "TPBank - 10387412607 - LÊ MINH QUANG",
  };

  const [quoteTemplate, setQuoteTemplate] = useState("");
  const [clientEmail, setClientEmail] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [isCopied, setIsCopied] = useState(false);

  useEffect(() => {
    const sections = document.querySelectorAll<HTMLElement>('[data-reveal], [data-reveal-item], [data-ink]');
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-revealed');
            observer.unobserve(entry.target);
          }
        });
      },
      // Tính theo màn hình chứ không theo tỉ lệ của khu: khu dài (bảng giá trên điện thoại) sẽ không bị hiện trễ.
      { rootMargin: "0px 0px -12% 0px" }
    );

    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const aboutSection = document.getElementById('about');
    const anchorSection = document.getElementById('projects') ?? document.getElementById('packages');
    if (aboutSection && anchorSection) anchorSection.before(aboutSection);
  }, []);

  const formatMoney = (amount: number) => {
    if (lang === 'en') {
      const usdAmount = amount / 24000;
      return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
        maximumFractionDigits: 0
      }).format(usdAmount);
    }
    return new Intl.NumberFormat("vi-VN", {
      style: "currency",
      currency: "VND",
    }).format(amount);
  };

  const selectCalcBase = (type: string, price: number, name: string) => {
    if (baseType === type) {
      setBasePrice(0);
      setBaseName("");
      setBaseType("");
    } else {
      setBasePrice(price);
      setBaseName(name);
      setBaseType(type);
    }
  };

  const selectPackage = (type: string, price: number, name: string) => {
    // Gói đang chọn sẵn mà bấm "Chọn" thì giữ nguyên, không bỏ chọn như khi bấm trong bảng tính.
    if (baseType !== type) selectCalcBase(type, price, name);
    scrollToSection("calculator");
  };

  const toggleAddon = (type: keyof typeof addons) => {
    setAddons((prev) => ({
      ...prev,
      ...(type === "androidTester600" ? {
        androidTester800: { ...prev.androidTester800, selected: false },
      } : {}),
      ...(type === "androidTester800" ? {
        androidTester600: { ...prev.androidTester600, selected: false },
      } : {}),
      [type]: {
        ...prev[type],
        selected: !prev[type].selected,
      },
    }));
  };

  const toggleDevService = (type: keyof typeof devServices) => {
    setDevServices(prev => {
      const next = { ...prev };
      const isSelecting = !prev[type].selected;
      
      if (isSelecting) {
        if (type.startsWith('ads-')) {
          (Object.keys(next) as Array<keyof typeof next>).filter(key => key.startsWith('ads-')).forEach(key => {
            next[key] = { ...next[key], selected: false };
          });
        }
        if (type === 'web-company' || type === 'web-custom') {
          next['web-landing'] = { ...next['web-landing'], selected: false };
          next['web-ecommerce'] = { ...next['web-ecommerce'], selected: false };
          if (type === 'web-company') next['web-custom'] = { ...next['web-custom'], selected: false };
          if (type === 'web-custom') next['web-company'] = { ...next['web-company'], selected: false };
        } else if (type === 'web-landing' || type === 'web-ecommerce') {
          next['web-company'] = { ...next['web-company'], selected: false };
          next['web-custom'] = { ...next['web-custom'], selected: false };
        }
      }

      next[type] = {
        ...next[type],
        selected: isSelecting
      };
      
      return next;
    });
  };

  const addonsTotal = Object.entries(addons).reduce(
    (sum, [key, addon]) => {
      if ((key === "androidTester600" || key === "androidTester800") && baseType === "ios") return sum;
      return addon.selected ? sum + addon.price : sum;
    },
    0
  );

  const activeAddons = Object.entries(addons)
    .filter(([key, addon]) => addon.selected && !((key === "androidTester600" || key === "androidTester800") && baseType === "ios"))
    .map(([_, addon]) => addon);

  const devTotal = Object.values(devServices).reduce((sum, s) => s.selected ? sum + s.price : sum, 0);
  const activeDevServices = Object.values(devServices).filter(s => s.selected && s.category !== 'film');
  const activeFilmServices = Object.values(devServices).filter(s => s.selected && s.category === 'film');

  /** Dịch vụ đi kèm của nhóm đang mở. */
  const tabAddons = (Object.entries(addons) as [keyof typeof addons, (typeof addons)[keyof typeof addons]][])
    .filter(([key, addon]) => addon.categories.includes(activeTab) && !((key === "androidTester600" || key === "androidTester800") && baseType === "ios"));
  /** Giá gốc gạch ngang, đã nhân hệ số. */
  const wasPrice = (text: string) => formatMoney(Math.round(parseInt(text.replace(/[^0-9]/g, '')) * multiplier));
  /** Những khối đang đứng trên máy báo giá. */
  const machineKinds: Kind[] = [
    ...(devAccountIncluded ? ["account" as const]
      : baseType === "android" || baseType === "ios" ? [baseType as Kind]
      : baseType === "combo" ? ["android" as const, "ios" as const]
      : baseType ? ["android" as const, "ios" as const, "care" as const] : []),
    ...new Set([...activeDevServices, ...activeFilmServices].map((service) => service.category as Kind)),
    ...activeAddons.map(() => "addon" as const),
  ];

  const openFilmQuote = () => {
    if (!devAccountIncluded && baseType) {
      setBasePrice(0);
      setBaseName("");
      setBaseType("");
    }
    setActiveTab('film');
    // Đợi tab Phim AI hiện xong rồi mới cuộn, để chiều cao bảng tính phí đổi không làm ngắt cú cuộn.
    window.requestAnimationFrame(() => window.requestAnimationFrame(() => {
      scrollToSection("calculator");
    }));
  };

  const devAccountBasePrice = devAccount.platform === 'android'
    ? (devAccount.accountType === 'organization' ? 2500000 : 1500000)
    : devAccount.platform === 'ios'
      ? (devAccount.accountType === 'organization' ? 3500000 : 2500000)
      : (devAccount.accountType === 'organization' ? 5500000 : 4000000);
  const devAccountSupportTotal = devAccount.accountType === 'organization'
    ? (devAccount.hasDuns === 'no' ? 1500000 : 0)
      + (devAccount.hasBusinessWebsite === 'no' ? 3000000 : 0)
      + (devAccount.hasBusinessEmail === 'no' ? 500000 : 0)
    : 0;
  const devAccountTotal = devAccountBasePrice + devAccountSupportTotal;
  const rawTotal = (devAccountIncluded ? devAccountTotal : basePrice) + addonsTotal + devTotal;
  const total = Math.round(rawTotal * multiplier);

  const qrUrl = `https://img.vietqr.io/image/tpbank-10387412607-compact2.png?amount=${total / 2}&accountName=LE%20MINH%20QUANG&addInfo=${encodeURIComponent(`Tam ung StorePublish`)}`;

  useEffect(() => {
    const filmOnly = activeFilmServices.length > 0 && !baseName && !devAccountIncluded && activeDevServices.length === 0;
    let text = filmOnly
      ? (lang === 'vi'
        ? `Kính gửi Anh/Chị,\n\nEm xin gửi thông tin báo giá chi tiết dịch vụ làm phim AI (thương hiệu StorePublish) cho dự án của mình:\n\n`
        : `Dear Sir/Madam,\n\nI am sending you the detailed quote for AI film production (StorePublish brand):\n\n`)
      : (lang === 'vi'
        ? `Kính gửi Anh/Chị,\n\nEm xin gửi thông tin báo giá chi tiết dịch vụ hỗ trợ đưa ứng dụng lên Store (thương hiệu StorePublish) cho dự án của mình:\n\n`
        : `Dear Sir/Madam,\n\nI am sending you the detailed service quote for publishing your application to the Store (StorePublish brand):\n\n`);
    
    if (!filmOnly) {
    text += lang === 'vi' ? `[1] GÓI DỊCH VỤ CHÍNH\n` : `[1] MAIN SERVICE PACKAGE\n`;
    text += lang === 'vi'
      ? `- Tên gói: ${devAccountIncluded ? 'Đăng ký tài khoản Dev' : baseName}\n`
      : `- Package name: ${devAccountIncluded ? 'Developer Account Registration' : baseName}\n`;
    text += lang === 'vi'
      ? `- Chi phí: ${formatMoney(devAccountIncluded ? devAccountTotal : basePrice)}\n`
      : `- Cost: ${formatMoney(devAccountIncluded ? devAccountTotal : basePrice)}\n`;
    }

    if (devAccountIncluded) {
      const platform = devAccount.platform === 'android' ? 'Android (Google Play)' : devAccount.platform === 'ios' ? 'iOS (Apple Developer)' : 'Android + iOS';
      const accountType = devAccount.accountType === 'organization'
        ? (lang === 'vi' ? 'Doanh nghiệp/Tổ chức' : 'Organization')
        : (lang === 'vi' ? 'Cá nhân/Không doanh nghiệp' : 'Individual/Non-organization');
      const yesNo = (value: string) => value === 'yes' ? (lang === 'vi' ? 'Có' : 'Yes') : (lang === 'vi' ? 'Chưa có' : 'No');

      text += lang === 'vi' ? `\n[2] ĐĂNG KÝ TÀI KHOẢN DEV\n` : `\n[2] DEVELOPER ACCOUNT REGISTRATION\n`;
      text += lang === 'vi' ? `- Nền tảng: ${platform}\n` : `- Platform: ${platform}\n`;
      text += lang === 'vi' ? `- Loại tài khoản: ${accountType}\n` : `- Account type: ${accountType}\n`;
      text += lang === 'vi' ? `- Phí đăng ký: ${formatMoney(devAccountBasePrice)}\n` : `- Registration fee: ${formatMoney(devAccountBasePrice)}\n`;
      if (devAccount.accountType === 'organization') {
        text += lang === 'vi' ? `- Mã D-U-N-S: ${yesNo(devAccount.hasDuns)}\n` : `- D-U-N-S number: ${yesNo(devAccount.hasDuns)}\n`;
        text += lang === 'vi' ? `- Website doanh nghiệp phục vụ đăng ký tài khoản Dev: ${yesNo(devAccount.hasBusinessWebsite)}\n` : `- Business website for developer-account registration: ${yesNo(devAccount.hasBusinessWebsite)}\n`;
        text += lang === 'vi' ? `- Email doanh nghiệp: ${yesNo(devAccount.hasBusinessEmail)}\n` : `- Business email: ${yesNo(devAccount.hasBusinessEmail)}\n`;
        if (devAccount.hasDuns === 'no') text += lang === 'vi' ? `- Hỗ trợ D-U-N-S: +${formatMoney(1500000)}\n` : `- D-U-N-S support: +${formatMoney(1500000)}\n`;
        if (devAccount.hasBusinessWebsite === 'no') text += lang === 'vi' ? `- Website doanh nghiệp phục vụ đăng ký tài khoản Dev: +${formatMoney(3000000)}\n` : `- Business website for developer-account registration: +${formatMoney(3000000)}\n`;
        if (devAccount.hasBusinessEmail === 'no') text += lang === 'vi' ? `- Email doanh nghiệp: +${formatMoney(500000)}\n` : `- Business email: +${formatMoney(500000)}\n`;
      }
    }

    if (activeDevServices.length > 0) {
      text += lang === 'vi' ? `\n[2] DỊCH VỤ LẬP TRÌNH\n` : `\n[2] DEVELOPMENT SERVICES\n`;
      activeDevServices.forEach((s) => {
        const sName = lang === 'vi' ? s.name : s.enName;
        text += `- ${sName}: +${formatMoney(s.price)}\n`;
      });
    }

    if (activeFilmServices.length > 0) {
      text += filmOnly
        ? (lang === 'vi' ? `[1] DỊCH VỤ LÀM PHIM AI\n` : `[1] AI FILM PRODUCTION\n`)
        : (lang === 'vi' ? `\n[2] DỊCH VỤ LÀM PHIM AI\n` : `\n[2] AI FILM PRODUCTION\n`);
      activeFilmServices.forEach((s) => {
        text += `- ${lang === 'vi' ? s.name : s.enName}: +${formatMoney(s.price)}\n`;
      });
    }

    if (activeAddons.length > 0) {
      text += lang === 'vi' ? `\n[3] TIỆN ÍCH BỔ SUNG\n` : `\n[3] ADD-ONS\n`;
      activeAddons.forEach((addon) => {
        const addonName = lang === 'vi' ? addon.name : (addon as any).enName || addon.name;
        text += `- ${addonName}: +${formatMoney(addon.price)}\n`;
      });
    }

    text += lang === 'vi' ? `\n[4] TỔNG QUAN CHI PHÍ\n` : `\n[4] COST OVERVIEW\n`;
    text += lang === 'vi' ? `- TỔNG CHI PHÍ DỰ KIẾN: ${formatMoney(total)}\n` : `- ESTIMATED TOTAL COST: ${formatMoney(total)}\n`;
    text += lang === 'vi' ? `- SỐ TIỀN TẠM ỨNG (50%): ${formatMoney(total / 2)}\n\n` : `- ADVANCE DEPOSIT (50%): ${formatMoney(total / 2)}\n\n`;

    text += lang === 'vi' ? `[5] CHI TIẾT HỖ TRỢ BAO GỒM\n` : `[5] SUPPORT DETAILS INCLUDE\n`;
    if (filmOnly) {
      text += lang === 'vi' ? `- Kịch bản, phân cảnh và bảng tạo hình nhân vật được duyệt trước khi sản xuất\n` : `- Script, storyboard and character sheets approved before production\n`;
      text += lang === 'vi' ? `- Giữ nhân vật nhất quán, dựng, chỉnh màu, nhạc nền và hiệu ứng\n` : `- Consistent characters, edit, color grading, music and effects\n`;
      text += lang === 'vi' ? `- Gồm 2 vòng chỉnh sửa cho mỗi sản phẩm\n` : `- 2 revision rounds included per deliverable\n`;
      text += lang === 'vi' ? `- Bàn giao file MP4 chất lượng cao (1080p) và toàn bộ poster/ảnh nhân vật\n\n` : `- Delivery of high-quality MP4 (1080p) plus all posters and character art\n\n`;
      text += lang === 'vi'
        ? `* Lưu ý: Giá chưa gồm bản quyền nhạc thương mại, diễn viên/giọng đọc người thật và gói credit model AI cao cấp theo yêu cầu riêng. Thời gian: TVC 3–5 ngày, phim 1 tập 5–7 ngày, series 10 tập 2–4 tuần.\n\n`
        : `* Note: Prices exclude commercial music licensing, real actors/voice talent and premium AI model credits requested separately. Timeline: ad spot 3–5 days, single episode 5–7 days, 10-episode series 2–4 weeks.\n\n`;
    } else {
    text += lang === 'vi' ? `- Build file release tối ưu hoàn chỉnh\n` : `- Build fully optimized release file\n`;
    text += lang === 'vi' ? `- Kiểm tra & cấu hình các thông số Store Listing\n` : `- Check & configure Store Listing parameters\n`;
    text += lang === 'vi' ? `- Khai báo các quyền riêng tư & thông tin an toàn dữ liệu\n` : `- Declare privacy rights & data safety information\n`;
    text += lang === 'vi' ? `- Đồng hành và giải trình xử lý phản hồi với Reviewer từ A-Z\n\n` : `- Accompany and explain feedback with Reviewer from A-Z\n\n`;

    text += lang === 'vi' 
      ? `* Lưu ý: Giá trên chưa bao gồm phí khởi tạo tài khoản Apple/Google và các chỉnh sửa cấu trúc lớn trong code gốc của ứng dụng.\n`
      : `* Note: The above price does not include Apple/Google account registration fees and major structural changes in the app's source code.\n`;
    text += lang === 'vi'
      ? `* Chính sách tài khoản & cọc: Tiền cọc không hoàn lại nếu lỗi phát sinh từ tài khoản Dev phía khách hàng (vi phạm chính sách/bị khóa); StorePublish hỗ trợ submit lại trên tài khoản khác.\n\n`
      : `* Account & Deposit policy: Deposits are non-refundable if issues arise from the client's Developer account (policy violations/suspension); we support re-submitting on another account.\n\n`;
    }

    text += lang === 'vi' ? `[6] THÔNG TIN THANH TOÁN & LIÊN HỆ\n` : `[6] PAYMENT & CONTACT INFO\n`;
    text += lang === 'vi' ? `- Người phụ trách: Lê Minh Quang\n` : `- Contact Person: Le Minh Quang\n`;
    text += `- Hotline/Zalo: ${profile.phone}\n`;
    text += `- Email: ${profile.email}\n`;
    text += lang === 'vi' ? `- Ngân hàng: ${profile.bank}\n` : `- Bank: TPBank - 10387412607 - LE MINH QUANG\n`;
    text += lang === 'vi' ? `- Nội dung chuyển khoản: Tam ung StorePublish\n` : `- Transfer Memo: Deposit StorePublish ${baseName}\n`;
    
    text += lang === 'vi' 
      ? `\nRất mong có cơ hội được đồng hành và hợp tác cùng Anh/Chị!\n\n`
      : `\nLooking forward to the opportunity to accompany and cooperate with you!\n\n`;
    text += lang === 'vi' 
      ? `Trân trọng,\nLê Minh Quang - StorePublish`
      : `Best regards,\nLe Minh Quang - StorePublish`;

    setQuoteTemplate(text);
  }, [baseName, basePrice, activeAddons, activeDevServices, activeFilmServices, total, profile, qrUrl, lang, devAccountIncluded, devAccount]);

  const copyFormQuote = async () => {
    try {
      const htmlQuote = quoteTemplate.replace(/\n/g, '<br/>') + `<br/><br/><p><strong>Mã QR Tạm ứng:</strong></p><img src="${qrUrl}" width="200" height="200" alt="QR Code" />`;
      
      const textBlob = new Blob([quoteTemplate + `\n\nLink QR Thanh toán: ${qrUrl}`], { type: 'text/plain' });
      const htmlBlob = new Blob([htmlQuote], { type: 'text/html' });
      
      const clipboardItem = new ClipboardItem({
        'text/plain': textBlob,
        'text/html': htmlBlob,
      });
      
      await navigator.clipboard.write([clipboardItem]);
    } catch (err) {
      navigator.clipboard.writeText(quoteTemplate + `\n\nLink QR Thanh toán: ${qrUrl}`);
    }
    
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  const handleZaloClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    
    // 1. Thử gọi Deep Link để ép mở App Zalo trên máy tính/điện thoại
    window.location.href = 'zalo://conversation?phone=0387412607';
    
    // 2. Nếu sau 500ms mà không mở được App (trình duyệt không bị blur), sẽ tự động nhảy sang Zalo Web
    setTimeout(() => {
      window.open('https://zalo.me/0387412607', '_blank');
    }, 500);
  };

  const sendEmail = async () => {
    if (!clientEmail) {
      alert(lang === 'vi' ? "Vui lòng nhập địa chỉ email của bạn!" : t.alert_email_req);
      return;
    }
    
    setIsSending(true);
    try {
      const res = await fetch("/api/send-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ to: clientEmail, quoteText: quoteTemplate, qrUrl }),
      });
      
      if (res.ok) {
        alert(lang === 'vi' ? "Đã gửi báo giá thành công vào email của bạn!" : t.alert_success);
        setClientEmail("");
      } else {
        const data = await res.json();
        alert(data.error || (lang === 'vi' ? "Có lỗi xảy ra, vui lòng thử lại." : t.alert_error));
      }
    } catch (error) {
      alert(lang === 'vi' ? "Không thể kết nối đến máy chủ." : t.alert_network);
    } finally {
      setIsSending(false);
    }
  };

  // Hiện trên tivi cuối màn đầu; máy không chạy được cảnh 3D thì hiện ngay trong khu giới thiệu.
  const aboutHead = (
    <>
      <SectionTitle text={lang === 'vi' ? 'Đồng hành cùng *sản phẩm số*' : 'Your digital *product partner*'} />
      <p className="section-lead">
        {lang === 'vi'
          ? 'StorePublish là đơn vị đồng hành cùng doanh nghiệp và đội ngũ sản phẩm trong hành trình xây dựng website, ứng dụng, hệ thống AI và phát hành sản phẩm số lên App Store, Google Play.'
          : 'StorePublish partners with businesses and product teams to build websites, apps, AI systems, and publish digital products to the App Store and Google Play.'}
      </p>
    </>
  );

  return (
    <div className="min-h-screen bg-[#f5f5f7] text-[#1d1d1f] font-sans selection:bg-[#0071e3] selection:text-white relative" lang={lang}>
      {/* Header */}
      <header className="site-header bg-white sticky top-0 w-full z-50 border-b border-[#1d1d1f]/10">
        <div className="max-w-6xl mx-auto px-4 md:px-6 h-12 flex items-center justify-between">
          <div className="flex items-center gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/icon.png?v=sp-logo" alt="StorePublish" className="w-6 h-6 object-contain" />
            <span className="font-semibold text-xs tracking-tight">StorePublish</span>
          </div>
          
          {/* Desktop Nav */}
          <nav className="hidden lg:flex space-x-8 whitespace-nowrap text-xs font-medium text-[#1d1d1f]/80">
            <a href="#about" className="hover:text-[#1d1d1f] transition-colors">{t.nav_about}</a>
            <a href="#projects" className="hover:text-[#1d1d1f] transition-colors">{lang === 'vi' ? 'Dự án' : 'Projects'}</a>
            <a href="#films" className="hover:text-[#1d1d1f] transition-colors">{lang === 'vi' ? 'Phim AI' : 'AI Films'}</a>
            <a href="#packages" className="hover:text-[#1d1d1f] transition-colors">{t.nav_pricing}</a>
            <a href="#calculator" className="hover:text-[#1d1d1f] transition-colors">{t.nav_calc}</a>
            <a href="#services" className="hover:text-[#1d1d1f] transition-colors">{t.nav_services}</a>
            <a href="#contact" className="hover:text-[#1d1d1f] transition-colors">{t.nav_contact}</a>
          </nav>
          
          <div className="flex items-center gap-4">
            <div className="flex items-center bg-[#f5f5f7] rounded-full p-0.5">
              <button
                onClick={() => setLang('vi')}
                className={`flex items-center gap-1 justify-center text-[11px] font-semibold tracking-wide px-2.5 py-1 rounded-full transition-all duration-200 ${
                  lang === 'vi' 
                    ? 'bg-white text-[#1d1d1f] shadow-[0_1px_2px_rgba(0,0,0,0.05),0_0_1px_rgba(0,0,0,0.1)]' 
                    : 'text-[#5f636e] hover:text-[#1d1d1f]'
                }`}
              >
                VI
              </button>
              <button
                onClick={() => setLang('en')}
                className={`flex items-center gap-1 justify-center text-[11px] font-semibold tracking-wide px-2.5 py-1 rounded-full transition-all duration-200 ${
                  lang === 'en' 
                    ? 'bg-white text-[#1d1d1f] shadow-[0_1px_2px_rgba(0,0,0,0.05),0_0_1px_rgba(0,0,0,0.1)]' 
                    : 'text-[#5f636e] hover:text-[#1d1d1f]'
                }`}
              >
                EN
              </button>
            </div>
            <a
              href="#calculator"
              className="hidden lg:flex whitespace-nowrap text-xs font-medium text-[#0071e3] hover:text-[#0077ed] items-center gap-1.5"
            >
              {t.nav_create_quote}
            </a>
            <button 
              className="lg:hidden text-current"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            >
              {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Menu */}
        {isMobileMenuOpen && (
          <div className="lg:hidden absolute top-12 left-0 w-full bg-white/95 backdrop-blur-md border-b border-[#1d1d1f]/10 shadow-lg py-4 px-4 flex flex-col gap-4">
            <a href="#about" onClick={() => setIsMobileMenuOpen(false)} className="text-sm font-medium text-[#1d1d1f]">{t.nav_about}</a>
            <a href="#projects" onClick={() => setIsMobileMenuOpen(false)} className="text-sm font-medium text-[#1d1d1f]">{lang === 'vi' ? 'Dự án' : 'Projects'}</a>
            <a href="#films" onClick={() => setIsMobileMenuOpen(false)} className="text-sm font-medium text-[#1d1d1f]">{lang === 'vi' ? 'Phim AI' : 'AI Films'}</a>
            <a href="#packages" onClick={() => setIsMobileMenuOpen(false)} className="text-sm font-medium text-[#1d1d1f]">{t.nav_pricing}</a>
            <a href="#calculator" onClick={() => setIsMobileMenuOpen(false)} className="text-sm font-medium text-[#1d1d1f]">{t.nav_calc}</a>
            <a href="#services" onClick={() => setIsMobileMenuOpen(false)} className="text-sm font-medium text-[#1d1d1f]">{t.nav_services}</a>
            <a href="#contact" onClick={() => setIsMobileMenuOpen(false)} className="text-sm font-medium text-[#1d1d1f]">{t.nav_contact}</a>
            <a href="#calculator" onClick={() => setIsMobileMenuOpen(false)} className="text-sm font-medium text-[#0071e3]">{t.nav_create_quote}</a>
          </div>
        )}
      </header>

      {/* Hero Section: sân khấu 3D chạy theo cuộn */}
      <HeroStage
        lang={lang}
        title={[t.hero_title_1, t.hero_title_2]}
        description={t.hero_desc}
        pricingLabel={t.hero_btn_pricing}
        calcLabel={t.hero_btn_calc}
        next={aboutHead}
      />

      <SmoothScroll />
      <Showcase lang={lang} onQuoteFilm={openFilmQuote} />
      <LowerMotion />

      {/* Bảng giá phát hành và dịch vụ phát triển: nội dung ở quote/packs.ts */}
      <Packages
        language={lang}
        title={t.pricing_title}
        lead={t.pricing_desc}
        select={t.btn_select}
        onPick={({ type, price, name }) => selectPackage(type, price, name)}
      />
      <Builds
        language={lang}
        title={lang === 'vi' ? 'Dịch vụ *phát triển*' : 'Development *services*'}
        lead={lang === 'vi' ? 'Bên cạnh xuất bản App, chúng tôi cung cấp dịch vụ Lập trình phần mềm toàn diện.' : 'Besides App Publishing, we provide full software development services.'}
        select={t.btn_select}
        onPick={(tab) => {
          if (tab) setActiveTab(tab);
          scrollToSection("calculator");
        }}
      />

      {/* Bảng tính phí: chọn dịch vụ bên trái, máy báo giá cộng tiền bên phải */}
      <section className="calc" data-live="" aria-labelledby="calc-title">
        <span id="calculator" className="calc-anchor" />
        <CalcStage>
          <header className="packs-head" id="calc-title">
            <SectionTitle text={t.calc_title} ink />
            <p>{t.calc_desc}</p>
          </header>
        </CalcStage>

        <div className="calc-grid">
          <div data-calc="pick" className="calc-pick">
            <ServiceTiles
              active={activeTab}
              onPick={setActiveTab}
              tiles={[
                { id: 'platform', block: 'android', label: lang === 'vi' ? 'Phát hành App' : 'App Publishing' },
                { id: 'dev-account', block: 'account', label: lang === 'vi' ? 'Tài khoản Dev' : 'Dev Account' },
                { id: 'web', block: 'web', label: 'Website' },
                { id: 'app', block: 'app', label: 'Mobile App' },
                { id: 'crm', block: 'crm', label: 'CRM Custom' },
                { id: 'ai', block: 'ai', label: lang === 'vi' ? 'Giải pháp AI' : 'AI Solutions' },
                { id: 'film', block: 'film', label: lang === 'vi' ? 'Phim AI' : 'AI Film' },
                { id: 'ads', block: 'ads', label: 'App Growth & Ads' },
              ]}
            />

            {activeTab === 'platform' && (
              <div className="calc-card">
                <h3>{lang === 'vi' ? '1. Nền tảng' : '1. Platform'}</h3>
                {[
                  { id: "android", name: "Basic Android", price: 1800000, was: 2000000, desc: lang === 'vi' ? "Phát hành lên Google Play" : "Publish to Google Play" },
                  { id: "ios", name: "Basic iOS", price: 2500000, was: 3000000, desc: lang === 'vi' ? "Phát hành lên App Store" : "Publish to App Store" },
                  { id: "combo", name: "Combo Dual Store", price: 4000000, was: 5500000, desc: lang === 'vi' ? "Cả Google Play và App Store" : "Both Google Play and App Store" },
                  { id: "full", name: "Full Support", price: 6500000, was: 8500000, desc: lang === 'vi' ? "Hỗ trợ toàn diện, bảo hành reject (không gồm bảo trì 1 tháng)" : "Full support, rejection warranty (1-month maintenance not included)" },
                ].map((pkg) => (
                  <OptionRow
                    key={pkg.id}
                    type="radio"
                    name={pkg.name}
                    note={pkg.desc}
                    was={formatMoney(Math.round(pkg.was * multiplier))}
                    price={formatMoney(Math.round(pkg.price * multiplier))}
                    on={baseType === pkg.id}
                    onToggle={() => selectCalcBase(pkg.id, pkg.price, pkg.name)}
                  />
                ))}
              </div>
            )}

            {activeTab === 'dev-account' && (
              <div className="calc-card">
                <div className="calc-top">
                  <div>
                    <h3>{lang === 'vi' ? 'Đăng ký tài khoản Dev' : 'Developer Account Registration'}</h3>
                    <p>{lang === 'vi' ? 'Chọn thông tin hồ sơ để nhận báo giá chính xác.' : 'Select your profile details for an accurate quote.'}</p>
                  </div>
                  <span className="calc-state" data-on={devAccountIncluded || undefined}>
                    {devAccountIncluded ? (lang === 'vi' ? 'Đã thêm vào báo giá' : 'Added to quote') : (lang === 'vi' ? 'Chọn cấu hình để báo giá' : 'Select a configuration to quote')}
                  </span>
                </div>

                <div className="calc-field">
                  <p>{lang === 'vi' ? 'Nền tảng đăng ký' : 'Registration platform'}</p>
                  <div className="keys" data-count="3">
                    {[
                      { value: 'android', label: 'Android', desc: 'Google Play Console' },
                      { value: 'ios', label: 'iOS', desc: 'Apple Developer' },
                      { value: 'both', label: 'Android + iOS', desc: lang === 'vi' ? 'Cả hai nền tảng' : 'Both platforms' },
                    ].map(option => (
                      <button key={option.value} type="button" aria-pressed={devAccount.platform === option.value} onClick={() => { setDevAccount(prev => ({ ...prev, platform: option.value })); setDevAccountIncluded(true); }}>
                        {option.label}
                        <small>{option.desc}</small>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="calc-field">
                  <p>{lang === 'vi' ? 'Loại tài khoản' : 'Account type'}</p>
                  <div className="keys" data-count="2">
                    {[
                      { value: 'individual', label: lang === 'vi' ? 'Cá nhân / Không doanh nghiệp' : 'Individual / Non-organization' },
                      { value: 'organization', label: lang === 'vi' ? 'Doanh nghiệp / Tổ chức' : 'Organization / Business' },
                    ].map(option => (
                      <button key={option.value} type="button" aria-pressed={devAccount.accountType === option.value} onClick={() => { setDevAccount(prev => ({ ...prev, accountType: option.value })); setDevAccountIncluded(true); }}>{option.label}</button>
                    ))}
                  </div>
                </div>

                {devAccount.accountType === 'organization' && [
                  { key: 'hasDuns', title: lang === 'vi' ? 'Mã D-U-N-S' : 'D-U-N-S number' },
                  { key: 'hasBusinessWebsite', title: lang === 'vi' ? 'Website doanh nghiệp phục vụ đăng ký Dev' : 'Business website for Dev registration' },
                  { key: 'hasBusinessEmail', title: lang === 'vi' ? 'Email doanh nghiệp' : 'Business email' },
                ].map(field => (
                  <div key={field.key} className="calc-field" data-inline="">
                    <p>{field.title}</p>
                    <div className="keys" data-count="2">
                      {[
                        { value: 'yes', label: lang === 'vi' ? 'Có' : 'Yes' },
                        { value: 'no', label: lang === 'vi' ? 'Chưa có' : 'No' },
                      ].map(option => (
                        <button key={option.value} type="button" aria-pressed={devAccount[field.key as keyof typeof devAccount] === option.value} onClick={() => { setDevAccount(prev => ({ ...prev, [field.key]: option.value })); setDevAccountIncluded(true); }}>{option.label}</button>
                      ))}
                    </div>
                  </div>
                ))}

                <div className="calc-sub">
                  <div>
                    <p>{lang === 'vi' ? 'Chi phí đăng ký dự kiến' : 'Estimated registration cost'}</p>
                    {devAccount.accountType === 'organization' && devAccountSupportTotal > 0 && (
                      <small>{lang === 'vi' ? `Đã gồm ${formatMoney(devAccountSupportTotal)} phí hỗ trợ hồ sơ còn thiếu.` : `Includes ${formatMoney(devAccountSupportTotal)} for missing business profile support.`}</small>
                    )}
                  </div>
                  <b>{formatMoney(Math.round(devAccountTotal * multiplier))}</b>
                </div>
              </div>
            )}

            {['web', 'app', 'crm', 'ai', 'film', 'ads'].includes(activeTab) && (
              <div className="calc-card">
                <h3>
                  {activeTab === 'web' ? (lang === 'vi' ? 'Lập trình Website' : 'Website Development')
                    : activeTab === 'app' ? (lang === 'vi' ? 'Lập trình Mobile App' : 'Mobile App Development')
                    : activeTab === 'ai' ? (lang === 'vi' ? 'Tư vấn & Triển khai AI' : 'AI Consulting & Implementation')
                    : activeTab === 'film' ? (lang === 'vi' ? 'Sản xuất Phim AI' : 'AI Film Production')
                    : activeTab === 'ads' ? 'App Growth & Ads'
                    : (lang === 'vi' ? 'Hệ thống CRM Custom' : 'Custom CRM System')}
                </h3>
                {activeTab === 'film' && <p>{lang === 'vi' ? 'Mỗi gói đã gồm 2 vòng chỉnh sửa và bàn giao MP4 1080p. Có thể chọn nhiều gói cùng lúc.' : 'Each package includes 2 revision rounds and 1080p MP4 delivery. You can combine several packages.'}</p>}
                {activeTab === 'ads' && <p>{lang === 'vi' ? 'Phí dịch vụ quản lý quảng cáo; chưa bao gồm ngân sách quảng cáo thanh toán trực tiếp cho Meta/TikTok.' : 'Advertising management service fee; Meta/TikTok ad spend is paid separately.'}</p>}
                {Object.entries(devServices).filter(([, s]) => s.category === activeTab).map(([key, service]) => (
                  <OptionRow
                    key={key}
                    name={lang === 'vi' ? service.name : service.enName}
                    note={lang === 'vi' ? service.desc : service.enDesc}
                    was={service.fakePrice ? wasPrice(service.fakePrice) : undefined}
                    price={formatMoney(Math.round(service.price * multiplier))}
                    on={service.selected}
                    onToggle={() => toggleDevService(key as keyof typeof devServices)}
                  />
                ))}
              </div>
            )}

            {tabAddons.length > 0 && (
              <div className="calc-card">
                <h3>{lang === 'vi' ? 'Tiện ích bổ sung (Dịch vụ đi kèm)' : 'Add-ons (Accompanied Services)'}</h3>
                {tabAddons.map(([key, addon]) => (
                  <OptionRow
                    key={key}
                    name={lang === 'vi' ? addon.name : addon.enName}
                    note={'desc' in addon ? (lang === 'vi' ? addon.desc : addon.enDesc) : undefined}
                    was={wasPrice(addon.fakePrice)}
                    price={formatMoney(Math.round(addon.price * multiplier))}
                    on={addon.selected}
                    onToggle={() => toggleAddon(key)}
                  />
                ))}
              </div>
            )}

            <div className="calc-card calc-factor">
              <div className="calc-top">
                <div>
                  <h3>{lang === 'vi' ? 'Hệ số nhân giá' : 'Price Multiplier'}</h3>
                  <p>{lang === 'vi' ? 'Phân khúc định giá' : 'Pricing segment'}</p>
                </div>
                <span className="calc-state" data-on="">
                  {multiplierMode === 'custom' ? `${lang === 'vi' ? 'Tự chọn' : 'Custom'} ×${multiplier.toFixed(1)}` : `×${multiplier.toFixed(1)}`}
                </span>
              </div>
              <Dial value={multiplier} min={1} max={5} />
              <div className="calc-factor-set">
                <div className="keys" data-count="3">
                  {([
                    { key: 'student', label: 'Student', value: 1.0 },
                    { key: 'freelancer', label: 'Freelancer', value: 1.8 },
                    { key: 'agency', label: 'Agency', value: 3.0 },
                  ] as const).map(preset => (
                    <button key={preset.key} type="button" aria-pressed={multiplierMode === preset.key} onClick={() => { setMultiplierMode(preset.key); setMultiplier(preset.value); }}>
                      {preset.label}
                      <small>×{preset.value.toFixed(1)}</small>
                    </button>
                  ))}
                </div>
                <label className="calc-slide">
                  <span>{lang === 'vi' ? 'Tùy chỉnh hệ số nhân:' : 'Custom multiplier:'} <b>×{multiplier.toFixed(1)}</b></span>
                  <input
                    type="range"
                    min="1.0"
                    max="5.0"
                    step="0.1"
                    value={multiplier}
                    onChange={e => { setMultiplier(parseFloat(e.target.value)); setMultiplierMode('custom'); }}
                    style={{ "--at": `${((multiplier - 1) / 4) * 100}%` } as CSSProperties}
                  />
                  <small>
                    <span>{lang === 'vi' ? 'Sàn (×1.0)' : 'Floor (×1.0)'}</span>
                    <span>×3.0</span>
                    <span>{lang === 'vi' ? 'Cao cấp (×5.0)' : 'Premium (×5.0)'}</span>
                  </small>
                </label>
              </div>
            </div>

            <div className="calc-card">
              <h3>{lang === 'vi' ? 'Bản xem trước báo giá' : 'Quote Preview'}</h3>
              <textarea readOnly value={quoteTemplate} aria-label={lang === 'vi' ? 'Bản xem trước báo giá' : 'Quote Preview'} />
            </div>

            {/* Điện thoại: tổng tiền luôn nằm dưới ngón tay trong lúc chọn */}
            <a className="calc-bar" href="#quote">
              <div>
                <small>{lang === 'vi' ? 'Tổng cộng' : 'Total'}</small>
                <strong><RollingNumber text={formatMoney(total)} /></strong>
              </div>
              <em>{lang === 'vi' ? 'Xem báo giá' : 'View quote'}</em>
            </a>
          </div>

          <div data-calc="sum" className="calc-sum" id="quote">
            <div className="calc-stick">
              <Machine kinds={machineKinds} amount={total} format={formatMoney} />
              <div className="paper-slot">
                <div className="paper">
                  <h3>{t.sum_title}</h3>
                  <ul>
                    {(devAccountIncluded || baseName || (activeDevServices.length === 0 && activeFilmServices.length === 0)) && (
                      <li>
                        <span>{devAccountIncluded ? (lang === 'vi' ? 'Đăng ký tài khoản Dev' : 'Developer Account Registration') : baseName}</span>
                        <b>{formatMoney(devAccountIncluded ? devAccountTotal : basePrice)}</b>
                      </li>
                    )}
                    {[...activeDevServices, ...activeFilmServices].map((s) => (
                      <li key={s.enName}>
                        <span>{lang === 'vi' ? s.name : s.enName}</span>
                        <b>+{formatMoney(s.price)}</b>
                      </li>
                    ))}
                    {activeAddons.map((addon) => (
                      <li key={addon.enName}>
                        <span>{lang === 'vi' ? addon.name : addon.enName}</span>
                        <b>+{formatMoney(addon.price)}</b>
                      </li>
                    ))}
                  </ul>
                  <p className="paper-total">
                    <span>{lang === 'vi' ? 'Tổng cộng' : 'Total'}</span>
                    <strong><RollingNumber text={formatMoney(total)} /></strong>
                  </p>
                  <div className="paper-pay">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={qrUrl} alt={lang === 'vi' ? 'Mã QR tạm ứng' : 'Deposit QR code'} width={120} height={120} loading="lazy" />
                    <div>
                      <p>{lang === 'vi' ? 'Quét mã tạm ứng (50%)' : 'Deposit QR Code (50%)'}</p>
                      <p>{lang === 'vi' ? 'Số tiền cần ck:' : 'Amount to transfer:'} <b>{formatMoney(total / 2)}</b></p>
                      <p>TPBank - {lang === 'vi' ? 'LÊ MINH QUANG' : 'LE MINH QUANG'}<br />10387412607</p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="calc-send">
                <div>
                  <input
                    type="email"
                    placeholder={lang === 'vi' ? "Nhập email để nhận báo giá..." : t.input_email}
                    aria-label={t.input_email}
                    value={clientEmail}
                    onChange={(e) => setClientEmail(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        sendEmail();
                      }
                    }}
                  />
                  <button type="button" onClick={sendEmail} disabled={isSending}>{isSending ? t.btn_sending : t.btn_send_email}</button>
                </div>
                <button type="button" onClick={copyFormQuote}>{isCopied ? t.btn_copied : t.btn_copy}</button>
                <a href="https://zalo.me/0387412607" onClick={handleZaloClick}>
                  <Image src="/zaloicon.jpg" alt="" width={24} height={24} /> {t.btn_zalo}
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Extra Costs & Notes (Unified) */}
      <section data-reveal className="py-20 border-t border-[#d2d2d7]/50 bg-white">
        <div className="max-w-6xl mx-auto px-4 md:px-6">
          <div data-book className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="bg-[#f5f5f7] rounded-[24px] p-8 shadow-[0_4px_24px_rgba(0,0,0,0.02)]">
              <h3 className="text-[27px] leading-tight font-semibold tracking-tight mb-8 text-[#16171a]">
                {activeTab === 'film'
                  ? (lang === 'vi' ? 'Chi phí phát sinh ngoài gói phim' : 'Costs outside the film package')
                  : (activeTab === 'web' || activeTab === 'crm') 
                  ? (lang === 'vi' ? 'Chi phí hạ tầng & bản quyền' : 'Infrastructure & license costs')
                  : (lang === 'vi' ? 'Chi phí riêng cho tài khoản Store' : 'Separate store account costs')}
              </h3>
              
              {activeTab === 'film' ? (
                <div className="space-y-6">
                  <div className="flex justify-between items-start gap-4 pb-6 border-b border-[#d2d2d7]/50">
                    <div>
                      <div className="text-[17px] font-semibold text-[#1d1d1f] mb-1">{lang === 'vi' ? 'Bản quyền nhạc thương mại' : 'Commercial music license'}</div>
                      <div className="text-[14px] text-[#5f636e]">{lang === 'vi' ? 'Nhạc có bản quyền dùng cho quảng cáo/phát sóng' : 'Licensed tracks for ads and broadcast'}</div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-[17px] font-semibold text-[#1d1d1f] mb-1">{lang === 'vi' ? 'Theo thực tế' : 'Actual cost'}</div>
                      <div className="ml-auto w-fit text-[13px] font-medium whitespace-nowrap text-[#5f636e] bg-[#e8e8ed] px-3 py-1 rounded-full">{lang === 'vi' ? 'Khách trả' : 'Client pays'}</div>
                    </div>
                  </div>
                  <div className="flex justify-between items-start gap-4 pb-6 border-b border-[#d2d2d7]/50">
                    <div>
                      <div className="text-[17px] font-semibold text-[#1d1d1f] mb-1">{lang === 'vi' ? 'Credit model AI cao cấp' : 'Premium AI model credits'}</div>
                      <div className="text-[14px] text-[#5f636e]">{lang === 'vi' ? 'Khi khách yêu cầu model/độ phân giải 4K riêng' : 'When a specific model or 4K output is requested'}</div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-[17px] font-semibold text-[#1d1d1f] mb-1">{lang === 'vi' ? 'Theo lượng dùng' : 'Pay as you go'}</div>
                      <div className="ml-auto w-fit text-[13px] font-medium whitespace-nowrap text-[#5f636e] bg-[#e8e8ed] px-3 py-1 rounded-full">{lang === 'vi' ? 'Tùy nhu cầu' : 'As needed'}</div>
                    </div>
                  </div>
                  <div className="flex justify-between items-start gap-4">
                    <div>
                      <div className="text-[17px] font-semibold text-[#1d1d1f] mb-1">{lang === 'vi' ? 'Diễn viên / giọng đọc người thật' : 'Real actors / voice talent'}</div>
                      <div className="text-[14px] text-[#5f636e]">{lang === 'vi' ? 'Thuê ngoài nếu cần gương mặt hoặc giọng thật' : 'Hired separately when real faces or voices are needed'}</div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-[17px] font-semibold text-[#1d1d1f] mb-1">{lang === 'vi' ? 'Báo giá riêng' : 'Quoted separately'}</div>
                      <div className="ml-auto w-fit text-[13px] font-medium whitespace-nowrap text-[#5f636e] bg-[#e8e8ed] px-3 py-1 rounded-full">{lang === 'vi' ? 'Tùy nhu cầu' : 'As needed'}</div>
                    </div>
                  </div>
                </div>
              ) : (activeTab === 'web' || activeTab === 'crm') ? (
                <div className="space-y-6">
                  <div className="flex justify-between items-start pb-6 border-b border-[#d2d2d7]/50">
                    <div>
                      <div className="text-[17px] font-semibold text-[#1d1d1f] mb-1">{lang === 'vi' ? 'Tên miền Quốc tế (.com, .net)' : 'International Domain (.com, .net)'}</div>
                      <div className="text-[14px] text-[#5f636e]">{lang === 'vi' ? 'Duy trì hằng năm thu bởi nhà đăng ký tên miền' : 'Annual maintenance fee charged by registrars'}<br/>{lang === 'vi' ? 'toàn cầu (GoDaddy, Namecheap, INet...)' : 'like GoDaddy, Namecheap, INet...'}</div>
                    </div>
                    <div className="text-right">
                      <div className="text-[17px] font-semibold text-[#1d1d1f] mb-1">{lang === 'vi' ? '300.000đ - 600.000đ/năm' : '$12 - $25/year'}</div>
                      <div className="ml-auto w-fit text-[13px] font-medium whitespace-nowrap text-[#5f636e] bg-[#e8e8ed] px-3 py-1 rounded-full">{lang === 'vi' ? 'Khách trả' : 'Client pays'}</div>
                    </div>
                  </div>
                  <div className="flex justify-between items-start pb-6 border-b border-[#d2d2d7]/50">
                    <div>
                      <div className="text-[17px] font-semibold text-[#1d1d1f] mb-1">{lang === 'vi' ? 'Hạ tầng Cloud Hosting / VPS' : 'Cloud Hosting / VPS'}</div>
                      <div className="text-[14px] text-[#5f636e]">{lang === 'vi' ? 'Máy chủ lưu trữ mã nguồn Website, cơ sở' : 'Server for website source code, database'}<br/>{lang === 'vi' ? 'dữ liệu và vận hành cổng APIs' : 'and API gateway operations'}</div>
                    </div>
                    <div className="text-right">
                      <div className="text-[17px] font-semibold text-[#1d1d1f] mb-1">{lang === 'vi' ? 'Từ 1.200.000đ/năm' : 'From $50/year'}</div>
                      <div className="ml-auto w-fit text-[13px] font-medium whitespace-nowrap text-[#5f636e] bg-[#e8e8ed] px-3 py-1 rounded-full">{lang === 'vi' ? 'Khách trả' : 'Client pays'}</div>
                    </div>
                  </div>
                  <div className="flex justify-between items-start">
                    <div>
                      <div className="text-[17px] font-semibold text-[#1d1d1f] mb-1">{lang === 'vi' ? 'Phí tích hợp API thương mại' : 'Commercial API Integration'}</div>
                      <div className="text-[14px] text-[#5f636e]">{lang === 'vi' ? 'Các dịch vụ gửi OTP SMS, AI ChatGPT,' : 'Services for SMS OTP, AI ChatGPT,'}<br/>{lang === 'vi' ? 'Bản đồ định vị Google Maps API cao cấp' : 'Premium Google Maps API tracking'}</div>
                    </div>
                    <div className="text-right">
                      <div className="text-[17px] font-semibold text-[#1d1d1f] mb-1">{lang === 'vi' ? 'Theo thực tế' : 'Actual usage'}</div>
                      <div className="ml-auto w-fit text-[13px] font-medium whitespace-nowrap text-[#8a5a00] bg-[#f59e0b]/15 px-3 py-1 rounded-full">{lang === 'vi' ? 'Lượng dùng' : 'Pay as you go'}</div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-6">
                  <div className="flex justify-between items-start gap-4 pb-6 border-b border-[#d2d2d7]/50">
                    <div>
                      <div className="text-[17px] font-semibold text-[#1d1d1f] mb-1">Google Play Developer Account</div>
                      <div className="text-[14px] text-[#5f636e]">{lang === 'vi' ? 'Phí một lần duy nhất thu bởi Google' : 'One-time fee charged by Google'}</div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-[17px] font-semibold text-[#1d1d1f] mb-1"><RollingNumber text="25 USD" /></div>
                      <div className="ml-auto w-fit text-[13px] font-medium whitespace-nowrap text-[#5f636e] bg-[#e8e8ed] px-3 py-1 rounded-full">{lang === 'vi' ? 'Khách trả' : 'Client pays'}</div>
                    </div>
                  </div>
                  <div className="flex justify-between items-start gap-4 pb-6 border-b border-[#d2d2d7]/50">
                    <div>
                      <div className="text-[17px] font-semibold text-[#1d1d1f] mb-1">Apple Developer Program</div>
                      <div className="text-[14px] text-[#5f636e]">{lang === 'vi' ? 'Phí duy trì hàng năm thu bởi Apple' : 'Annual maintenance fee charged by Apple'}</div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-[17px] font-semibold text-[#1d1d1f] mb-1"><RollingNumber text={lang === 'vi' ? '99 USD/năm' : '99 USD/year'} /></div>
                      <div className="ml-auto w-fit text-[13px] font-medium whitespace-nowrap text-[#5f636e] bg-[#e8e8ed] px-3 py-1 rounded-full">{lang === 'vi' ? 'Khách trả' : 'Client pays'}</div>
                    </div>
                  </div>
                  <div className="flex justify-between items-start gap-4 pb-6 border-b border-[#d2d2d7]/50">
                    <div>
                      <div className="text-[17px] font-semibold text-[#1d1d1f] mb-1">{lang === 'vi' ? 'Domain chứa Privacy Policy' : 'Domain with Privacy Policy'}</div>
                      <div className="text-[14px] text-[#5f636e]">{lang === 'vi' ? 'Website hiển thị thông tin quyền riêng tư' : 'Website displaying privacy policy information'}</div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-[17px] font-semibold text-[#1d1d1f] mb-1">{lang === 'vi' ? 'Tự trang bị' : 'Self-provided'}</div>
                      <div className="ml-auto w-fit text-[13px] font-medium whitespace-nowrap text-[#5f636e] bg-[#e8e8ed] px-3 py-1 rounded-full">{lang === 'vi' ? 'Miễn phí nếu có sẵn' : 'Free if available'}</div>
                    </div>
                  </div>
                  <div className="flex justify-between items-start gap-4">
                    <div>
                      <div className="text-[17px] font-semibold text-[#1d1d1f] mb-1">{lang === 'vi' ? 'Thiết kế screenshots / icon' : 'Screenshots / icon design'}</div>
                      <div className="text-[14px] text-[#5f636e]">{lang === 'vi' ? 'Hình ảnh quảng bá chuẩn kích thước cho Store' : 'Standard size promotional images for Store'}</div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-[17px] font-semibold text-[#1d1d1f] mb-1">{lang === 'vi' ? 'Tính riêng' : 'Priced separately'}</div>
                      <div className="ml-auto w-fit text-[13px] font-medium whitespace-nowrap text-[#5f636e] bg-[#e8e8ed] px-3 py-1 rounded-full">{lang === 'vi' ? 'Tùy nhu cầu' : 'As needed'}</div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="bg-[#f5f5f7] rounded-[24px] p-8 shadow-[0_4px_24px_rgba(0,0,0,0.02)]">
               <h3 className="text-[27px] leading-tight font-semibold tracking-tight mb-8 text-[#16171a]">
                 {(activeTab === 'web' || activeTab === 'crm') 
                   ? (lang === 'vi' ? 'Ghi chú trách nhiệm & cam kết' : 'Important notes & guarantees')
                   : (lang === 'vi' ? 'Ghi chú quan trọng & Cam kết' : 'Important notes & guarantees')}
               </h3>
               
               {activeTab === 'film' ? (
                  <div data-read className="space-y-6 text-[15px] text-[#1d1d1f] leading-relaxed">
                    <p>
                      <span className="font-semibold text-[#16171a] mr-1">{lang === 'vi' ? 'Quy trình:' : 'Process:'}</span>
                      <span>{lang === 'vi' ? 'Duyệt kịch bản, storyboard và tạo hình nhân vật trước, sau đó mới sản xuất video để hạn chế làm lại.' : 'Script, storyboard and character designs are approved first, then video production starts, so rework stays minimal.'}</span>
                    </p>
                    <p>
                      <span className="font-semibold text-[#16171a] mr-1">{lang === 'vi' ? 'Chỉnh sửa:' : 'Revisions:'}</span>
                      <span>{lang === 'vi' ? 'Mỗi sản phẩm gồm 2 vòng chỉnh sửa. Thay đổi kịch bản lớn sau khi đã duyệt được tính như một vòng mới.' : 'Each deliverable includes 2 revision rounds. Major script changes after approval count as a new round.'}</span>
                    </p>
                    <p>
                      <span className="font-semibold text-[#16171a] mr-1">{lang === 'vi' ? 'Quyền sử dụng:' : 'Usage rights:'}</span>
                      <span>{lang === 'vi' ? 'Sau khi thanh toán 100%, khách hàng toàn quyền sử dụng thành phẩm cho mục đích thương mại; StorePublish được dùng trích đoạn làm portfolio nếu khách đồng ý.' : 'After 100% payment the client may use the final films commercially; StorePublish may show excerpts in its portfolio with the client’s consent.'}</span>
                    </p>
                    <p>
                      <span className="font-semibold text-[#16171a] mr-1">{lang === 'vi' ? 'Nội dung:' : 'Content:'}</span>
                      <span>{lang === 'vi' ? 'Không nhận sản xuất nội dung giả mạo người thật, vi phạm pháp luật hoặc chính sách của nền tảng phát hành.' : 'We do not produce content that impersonates real people or breaks the law or platform policies.'}</span>
                    </p>
                  </div>
               ) : (activeTab === 'web' || activeTab === 'crm') ? (
                  <div data-read className="space-y-6 text-[15px] text-[#1d1d1f] leading-relaxed">
                    <p>
                      <span className="font-semibold text-[#16171a] mr-1">{lang === 'vi' ? 'Hạ tầng vận hành:' : 'Operating Infrastructure:'}</span> 
                      <span>{lang === 'vi' ? 'Toàn bộ bảng giá dịch vụ lập trình chưa bao gồm chi phí thuê bao hệ thống bên thứ ba, hạ tầng tên miền, máy chủ VPS Cloud lưu trữ hoặc các phần mềm quản trị cấu hình bản quyền.' : 'The development pricing does not include third-party system subscription fees, domain infrastructure, VPS Cloud hosting servers, or licensed configuration management software.'}</span>
                    </p>
                    <p>
                      <span className="font-semibold text-[#16171a] mr-1">{lang === 'vi' ? 'Sở hữu mã nguồn:' : 'Source Code:'}</span> 
                      <span>{lang === 'vi' ? 'Sau khi hoàn thành nghiệm thu thanh toán 100% giá trị hợp đồng/gói dịch vụ, bàn giao toàn bộ Source code sạch và bàn giao quyền quản trị hệ thống hosting/tên miền cho khách hàng.' : 'Upon completion of acceptance and 100% payment of the contract/service package, we will hand over the clean source code and the hosting/domain system administration rights to the client.'}</span>
                    </p>
                    <p>
                      <span className="font-semibold text-[#16171a] mr-1">{lang === 'vi' ? 'Cam kết bảo hành:' : 'Warranty Guarantee:'}</span> 
                      <span>{lang === 'vi' ? 'Hỗ trợ khắc phục lỗi phát sinh (bugs) trong vòng 3 - 6 tháng đầu tiên vận hành hệ thống miễn phí. Không bao gồm các yêu cầu viết thêm tính năng mới hoặc thay đổi kiến trúc cơ sở dữ liệu lớn so với thỏa thuận ban đầu.' : 'Free support to fix bugs within the first 3 - 6 months of system operation. Excludes requests to write new features or make major changes to the database architecture compared to the original agreement.'}</span>
                    </p>
                  </div>
               ) : (
                  <div data-read className="space-y-6 text-[15px] text-[#1d1d1f] leading-relaxed">
                    <p>
                      <span className="font-semibold text-[#16171a] mr-1">{lang === 'vi' ? 'Loại trừ chi phí:' : 'Cost Exclusions:'}</span>
                      <span>{lang === 'vi' ? 'Giá trên chưa bao gồm phí đăng ký tài khoản Google Play Developer (25$), Apple Developer (99$/năm), chi phí thiết kế icon/screenshot chuyên nghiệp, hosting/server và sửa đổi lớn trong source code gốc của ứng dụng.' : 'The above prices do not include Google Play Developer ($25) or Apple Developer ($99/year) registration fees, professional icon/screenshot design costs, hosting/servers, and major modifications to the app source code.'}</span>
                    </p>
                    <p>
                      <span className="font-semibold text-[#16171a] mr-1">{lang === 'vi' ? 'Duyệt ứng dụng:' : 'App Approval:'}</span>
                      <span>{lang === 'vi' ? 'Quá trình xét duyệt ứng dụng phụ thuộc 100% vào chính sách xét duyệt của Google Play và App Store.' : 'The app review process depends 100% on the review policies of Google Play and the App Store.'}</span>
                    </p>
                    <p>
                      <span className="font-semibold text-[#16171a] mr-1">{lang === 'vi' ? 'Tài khoản Dev & Tiền cọc:' : 'Dev Account & Deposit:'}</span>
                      <span>{lang === 'vi' ? 'Khi đăng app, nếu phát sinh lỗi thuộc về tài khoản Developer do khách hàng cung cấp (tài khoản vi phạm chính sách, bị khoá/treo hoặc các lỗi từ phía tài khoản đó), bên mình sẽ không hoàn lại tiền cọc. StorePublish sẽ hỗ trợ nộp lại (re-submit) ứng dụng trên một tài khoản Developer khác do khách hàng cung cấp; trường hợp khách hàng muốn dừng dịch vụ thì tiền cọc sẽ không được hoàn trả.' : 'During app submission, if an error or rejection is caused by the client\'s provided Developer account (such as account policy violations, account suspension, or issues on that account), the deposit will not be refunded. StorePublish will support re-submitting the app on another Developer account provided by the client; if the client decides to discontinue the service, the deposit is non-refundable.'}</span>
                    </p>
                    <p>
                      <span className="font-semibold text-[#16171a] mr-1">{lang === 'vi' ? 'Cam kết từ mình:' : 'My Guarantee:'}</span>
                      <span>{lang === 'vi' ? 'Mình sẽ hỗ trợ cấu hình, tối ưu hồ sơ đăng ký tốt nhất, gỡ lỗi kỹ thuật cơ bản và hỗ trợ giải trình lý do với Google/Apple reviewer để tăng tỷ lệ được duyệt ở mức cao nhất có thể. Không cam kết duyệt 100% đối với các app vi phạm nghiêm trọng luật pháp hoặc chính sách ngặt nghèo của hệ thống.' : 'I will support the best configuration, store listing optimization, basic technical debugging, and explanations to Google/Apple reviewers to maximize the approval rate. I do not guarantee 100% approval for apps that seriously violate laws or strict system policies.'}</span>
                    </p>
                  </div>
               )}
            </div>
          </div>
        </div>
      </section>

      {/* Chi tiết toàn bộ dịch vụ: nội dung và giá nằm trong lower/services.ts */}
      <ServicesStage
        lang={lang}
        title={lang === 'vi' ? 'Chi tiết *toàn bộ dịch vụ*' : 'Every service *in detail*'}
        lead={lang === 'vi' ? 'Danh sách đầy đủ tất cả các dịch vụ hỗ trợ đưa ứng dụng lên các kho ứng dụng, áp dụng linh hoạt theo độ phức tạp của app.' : 'Full list of app publishing support services, flexibly applied depending on app complexity.'}
      />

      {/* StorePublish Section */}
      <section id="about" data-reveal className="py-24 bg-[#f5f5f7] border-t border-[#d2d2d7]/50 overflow-hidden">
        <div className="max-w-6xl mx-auto px-4 md:px-6">
          <div data-reveal-item className="about-head text-center max-w-3xl mx-auto mb-16">{aboutHead}</div>

          <div className="about-photos grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            <div data-reveal-item style={{ animationDelay: '100ms' }} className="tilt-card lg:col-span-7 relative min-h-[360px] md:min-h-[470px] rounded-[24px] overflow-hidden bg-white group shadow-[0_4px_24px_rgba(0,0,0,0.04)]">
              <Image src="/storepublish-office.png" alt="StorePublish office exterior" fill sizes="(max-width: 1024px) 100vw, 58vw" className="object-cover transition-transform duration-700 ease-out group-hover:scale-105" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#022640]/80 via-[#022640]/10 to-transparent" />
              <div className="absolute left-7 right-7 bottom-7 md:left-9 md:right-9 md:bottom-9">
                <p className="text-white/80 text-[15px] font-medium mb-1">StorePublish</p>
                <p className="text-white text-xl md:text-2xl font-semibold tracking-tight">{lang === 'vi' ? 'Không gian làm việc cho những sản phẩm số chỉn chu.' : 'A workspace for polished digital products.'}</p>
              </div>
            </div>

            <div data-reveal-item style={{ animationDelay: '180ms' }} className="lg:col-span-5 grid grid-cols-2 gap-4">
              {[
                { src: '/storepublish-meeting-room.png', alt: 'StorePublish meeting room', title: lang === 'vi' ? 'Tư vấn & chiến lược' : 'Consulting & strategy', className: 'col-span-2 min-h-[220px]' },
                { src: '/storepublish-workspace.png', alt: 'StorePublish workspace', title: lang === 'vi' ? 'Thiết kế & phát triển' : 'Design & development', className: 'min-h-[180px]' },
                { src: '/storepublish-lounge.png', alt: 'StorePublish lounge', title: lang === 'vi' ? 'Kết nối & đồng hành' : 'Connect & collaborate', className: 'min-h-[180px]' },
              ].map((image) => (
                <div key={image.src} className={`${image.className} tilt-card relative rounded-[24px] overflow-hidden group bg-white shadow-[0_4px_24px_rgba(0,0,0,0.04)]`}>
                  <Image src={image.src} alt={image.alt} fill sizes="(max-width: 1024px) 50vw, 24vw" className="object-cover transition-transform duration-700 ease-out group-hover:scale-110" />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/5 to-transparent opacity-80 group-hover:opacity-100 transition-opacity duration-500" />
                  <p className="absolute left-4 bottom-4 text-white text-[13px] font-semibold tracking-tight">{image.title}</p>
                </div>
              ))}
            </div>
          </div>

          <div data-reveal-item style={{ animationDelay: '240ms' }} className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-8">
            {[
              { vi: 'Sản phẩm số', en: 'Digital products', descVi: 'Website, mobile app và hệ thống vận hành theo nhu cầu thực tế.', descEn: 'Websites, mobile apps, and operations systems built for real needs.' },
              { vi: 'AI & tự động hoá', en: 'AI & automation', descVi: 'Tư vấn và triển khai AI để tối ưu quy trình doanh nghiệp.', descEn: 'AI consulting and implementation to improve business workflows.' },
              { vi: 'Phát hành Store', en: 'Store publishing', descVi: 'Chuẩn bị hồ sơ, xử lý quy trình và hỗ trợ phát hành ứng dụng.', descEn: 'Profile preparation, process support, and app publishing assistance.' },
            ].map((item) => (
              <div key={item.vi} className="bg-white rounded-[24px] p-8 shadow-[0_4px_24px_rgba(0,0,0,0.04)] transition-transform duration-300 hover:-translate-y-1">
                <h3 className="text-[17px] font-semibold text-[#1d1d1f] mb-2">{lang === 'vi' ? item.vi : item.en}</h3>
                <p className="text-[14px] text-[#5f636e] leading-relaxed">{lang === 'vi' ? item.descVi : item.descEn}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <Finale lang={lang} title={[t.hero_title_1, t.hero_title_2]} />

      {/* Footer */}
      <footer id="contact" className="py-16 bg-white text-[#1d1d1f] border-t border-[#d2d2d7]/50">
        <div className="max-w-6xl mx-auto px-4 md:px-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-12 mb-12">
            <div data-reveal-item>
              <h2 className="text-4xl font-semibold tracking-tight mb-4 text-[#16171a]">StorePublish</h2>
              <p className="text-[#5f636e] max-w-sm text-[15px]">{lang === 'vi' ? 'Giải pháp trọn gói đưa ứng dụng lên App Store và Google Play.' : 'End-to-end solution for publishing apps to the App Store and Google Play.'}</p>
            </div>
            <div data-reveal-item style={{ animationDelay: '140ms' }} className="grid grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] gap-5 sm:gap-8">
              <div>
                <h3 className="text-[17px] font-semibold tracking-tight mb-6 text-[#16171a]">
                  {lang === 'vi' ? 'Liên hệ' : 'Contact'}
                </h3>
                <ul className="space-y-4 text-[14px]">
                  <li>
                    <a href="mailto:lmquang.devops@gmail.com" className="hover:text-[#1d1d1f] text-[#5f636e] transition-colors flex items-center gap-3">
                      <Mail className="w-5 h-5" /> Email
                    </a>
                  </li>
                  <li>
                    <a href="https://zalo.me/0387412607" target="_blank" rel="noopener noreferrer" className="hover:text-[#1d1d1f] text-[#5f636e] transition-colors flex items-center gap-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src="/zaloicon.jpg" alt="Zalo" className="w-5 h-5" /> <span>Zalo <span className="whitespace-nowrap">(0387 412 607)</span></span>
                    </a>
                  </li>
                  <li>
                    <a href="https://www.facebook.com/profile.php?id=61592576199560" target="_blank" rel="noopener noreferrer" className="hover:text-[#1d1d1f] text-[#5f636e] transition-colors flex items-center gap-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src="/facebook-icon.png" alt="Facebook" className="-ml-1 -mr-1 h-7 w-7 rounded-full" /> {lang === 'vi' ? 'Fanpage StorePublish' : 'StorePublish Fanpage'}
                    </a>
                  </li>
                </ul>
              </div>
              <div>
                <div className="h-40 w-full overflow-hidden rounded-[16px] border border-[#d2d2d7]/50 bg-[#f5f5f7] shadow-[0_4px_16px_rgba(0,0,0,0.04)] sm:h-44">
                  <iframe
                    title="StorePublish location map"
                    src="https://maps.google.com/maps?q=Vinhomes%20Grand%20Park%2C%20Ho%20Chi%20Minh%20City&t=&z=14&ie=UTF8&iwloc=&output=embed"
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                    className="h-full w-full border-0"
                  />
                </div>
              </div>
            </div>
          </div>
          <div className="pt-8 border-t border-[#1d1d1f]/10 flex flex-col md:flex-row justify-between items-center gap-4 text-[14px] text-[#5f636e]">
            <p>© 2026 StorePublish Inc. By Le Minh Quang.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
