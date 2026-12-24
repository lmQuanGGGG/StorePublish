"use client";

import { useState, useEffect, useRef } from "react";
import Image from "next/image";
import {
  Smartphone,
  Check,
  Plus,
  Copy,
  MessageSquare,
  Menu,
  X,
  SquareArrowOutUpRight,
  Mail
} from "lucide-react";
import { translations } from "./translations";
import CardDeal from "./stage/CardDeal";
import HeroStage from "./stage/HeroStage";
import Showcase from "./showcase/Showcase";
import SmoothScroll, { scrollToSection } from "./SmoothScroll";

/** Tiêu đề của một khu; mấy từ đặt giữa hai dấu * dùng kiểu chữ nghiêng có chân. */
function SectionTitle({ text }: { text: string }) {
  return <h2 className="section-title">{text.split("*").map((part, index) => (index % 2 ? <em key={index}>{part}</em> : part))}</h2>;
}

export default function Home() {
  const [lang, setLang] = useState<'vi' | 'en'>('vi');
  const t = translations[lang];
  const serviceTabsRef = useRef<HTMLDivElement>(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('platform');
  const [activeServicePage, setActiveServicePage] = useState('store');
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
    const tabs = serviceTabsRef.current;
    if (!tabs) return;

    let frameId: number;
    let pausedUntil = 0;
    let isHovering = false;
    let isOnScreen = false; // Ngoài màn hình thì đứng yên, khỏi tốn máy.
    let previousTime = performance.now();
    let virtualScroll = tabs.scrollLeft;
    const getLoopWidth = () => {
      const firstSet = tabs.querySelector<HTMLElement>('[data-service-tab-set]');
      const gap = Number.parseFloat(getComputedStyle(tabs).gap) || 0;
      return firstSet ? firstSet.offsetWidth + gap : 0;
    };
    const pause = () => { pausedUntil = Date.now() + 3000; };
    const pauseOnHover = () => { isHovering = true; };
    const resumeAfterHover = () => {
      isHovering = false;
      previousTime = performance.now();
      virtualScroll = tabs.scrollLeft;
    };
    const scrollTabs = (currentTime: number) => {
      const elapsed = Math.min(currentTime - previousTime, 100);
      previousTime = currentTime;
      if (isOnScreen && !isHovering && Date.now() > pausedUntil && tabs.scrollWidth > tabs.clientWidth) {
        const loopWidth = getLoopWidth();
        virtualScroll += elapsed * 0.04;
        if (loopWidth > 0 && virtualScroll >= loopWidth) virtualScroll -= loopWidth;
        tabs.scrollLeft = virtualScroll;
      }
      frameId = requestAnimationFrame(scrollTabs);
    };

    tabs.addEventListener('pointerdown', pause);
    tabs.addEventListener('wheel', pause);
    tabs.addEventListener('mouseenter', pauseOnHover);
    tabs.addEventListener('mouseleave', resumeAfterHover);
    const observer = new IntersectionObserver(([entry]) => { isOnScreen = entry.isIntersecting; });
    observer.observe(tabs);
    frameId = requestAnimationFrame(scrollTabs);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frameId);
      tabs.removeEventListener('pointerdown', pause);
      tabs.removeEventListener('wheel', pause);
      tabs.removeEventListener('mouseenter', pauseOnHover);
      tabs.removeEventListener('mouseleave', resumeAfterHover);
    };
  }, [lang]);

  useEffect(() => {
    const sections = document.querySelectorAll<HTMLElement>('[data-reveal], [data-reveal-item]');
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
    const pages = ['store', 'web', 'app', 'crm-ai', 'film', 'dev', 'ads'];
    const services = document.getElementById('services');
    if (!services) return;
    // Mỗi lần đổi thẻ là vẽ lại cả trang, nên chỉ đổi khi khu Dịch vụ đang trên màn hình; để chạy ngầm thì cuộn ở khu khác bị khựng.
    let isOnScreen = false;
    const observer = new IntersectionObserver(([entry]) => { isOnScreen = entry.isIntersecting; });
    observer.observe(services);
    const timer = window.setInterval(() => {
      if (!isOnScreen) return;
      setActiveServicePage((current) => pages[(pages.indexOf(current) + 1) % pages.length]);
    }, 7000);
    return () => {
      observer.disconnect();
      window.clearInterval(timer);
    };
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
    selectCalcBase(type, price, name);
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
      <CardDeal />

      {/* Pricing Packages */}
      <section id="packages" data-reveal className="py-20 scroll-mt-12 relative z-10">
        <div className="max-w-6xl mx-auto px-4 md:px-6">
          <div className="text-center mb-16">
            <SectionTitle text={t.pricing_title} />
            <p className="section-lead">{t.pricing_desc}</p>
          </div>

          <div data-deal className="deal-grid grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {/* Card 1 */}
            <div data-tilt="7" className="deal-card bg-white rounded-[24px] p-8 flex flex-col justify-between shadow-[0_4px_24px_rgba(0,0,0,0.04)]">
              <div>
                <h3 className="text-[28px] font-semibold tracking-tight text-[#1d1d1f] mb-1">Android</h3>
                <p className="text-[15px] text-[#5f636e] font-medium mb-8">Basic</p>
                <div className="flex items-end gap-2 mb-8">
                  <div className="text-3xl font-semibold text-[#1d1d1f] tracking-tight">{lang === 'vi' ? '1.8M' : '$75'}</div>
                  <div className="text-[17px] font-medium text-[#5f636e] line-through mb-1">{lang === 'vi' ? '2.0M' : '$83'}</div>
                </div>
                <ul className="space-y-4 mb-8 text-[15px] text-[#1d1d1f]">
                  <li className="flex items-start gap-3"><Check className="w-5 h-5 text-[#5f636e] shrink-0" />{lang === 'vi' ? 'Build file .aab' : 'Build .aab file'}</li>
                  <li className="flex items-start gap-3"><Check className="w-5 h-5 text-[#5f636e] shrink-0" />{lang === 'vi' ? 'Kiểm tra cấu hình' : 'Check configuration'}</li>
                  <li className="flex items-start gap-3"><Check className="w-5 h-5 text-[#5f636e] shrink-0" />{lang === 'vi' ? 'Upload Google Play' : 'Upload to Google Play'}</li>
                </ul>
              </div>
              <button
                onClick={() => selectPackage("android", 1800000, "Basic Android")}
                className="w-full bg-[#f5f5f7] hover:bg-[#e8e8ed] text-[#1d1d1f] py-3 rounded-full text-[15px] font-medium transition-colors"
              >
                {t.btn_select}
              </button>
            </div>

            {/* Card 2 */}
            <div data-tilt="7" className="deal-card bg-white rounded-[24px] p-8 flex flex-col justify-between shadow-[0_4px_24px_rgba(0,0,0,0.04)]">
              <div>
                <h3 className="text-[28px] font-semibold tracking-tight text-[#1d1d1f] mb-1">iOS</h3>
                <p className="text-[15px] text-[#5f636e] font-medium mb-8">Basic</p>
                <div className="flex items-end gap-2 mb-8">
                  <div className="text-3xl font-semibold text-[#1d1d1f] tracking-tight">{lang === 'vi' ? '2.5M' : '$104'}</div>
                  <div className="text-[17px] font-medium text-[#5f636e] line-through mb-1">{lang === 'vi' ? '3.0M' : '$125'}</div>
                </div>
                <ul className="space-y-4 mb-8 text-[15px] text-[#1d1d1f]">
                  <li className="flex items-start gap-3"><Check className="w-5 h-5 text-[#5f636e] shrink-0" />{lang === 'vi' ? 'Build file .ipa' : 'Build .ipa file'}</li>
                  <li className="flex items-start gap-3"><Check className="w-5 h-5 text-[#5f636e] shrink-0" />{lang === 'vi' ? 'Cấu hình Profile' : 'Profile configuration'}</li>
                  <li className="flex items-start gap-3"><Check className="w-5 h-5 text-[#5f636e] shrink-0" />{lang === 'vi' ? 'Upload App Store' : 'Upload to App Store'}</li>
                </ul>
              </div>
              <button
                onClick={() => selectPackage("ios", 2500000, "Basic iOS")}
                className="w-full bg-[#f5f5f7] hover:bg-[#e8e8ed] text-[#1d1d1f] py-3 rounded-full text-[15px] font-medium transition-colors"
              >
                {t.btn_select}
              </button>
            </div>

            {/* Card 3 - Highlighted */}
            <div data-tilt="7" className="deal-card deal-card--dark bg-[#1d1d1f] rounded-[24px] p-8 flex flex-col justify-between shadow-[0_4px_24px_rgba(0,0,0,0.08)] relative">
              <div className="absolute top-7 right-6 md:top-6 md:right-8 text-[#f5f5f7] text-[12px] md:text-[13px] font-medium px-3 py-1 bg-white/12 rounded-full">
                {t.price_popular}
              </div>
              <div>
                <h3 className="text-2xl md:text-[28px] leading-tight font-semibold tracking-tight text-[#f5f5f7] mb-1">Combo</h3>
                <p className="text-[15px] text-[#a5a9b3] font-medium mb-8">Dual Store</p>
                <div className="flex items-end gap-2 mb-8">
                  <div className="text-3xl font-semibold text-[#f5f5f7] tracking-tight">{lang === 'vi' ? '4.0M' : '$166'}</div>
                  <div className="text-[17px] font-medium text-[#a5a9b3] line-through mb-1">{lang === 'vi' ? '5.5M' : '$229'}</div>
                </div>
                <ul className="space-y-4 mb-8 text-[15px] text-[#f5f5f7]">
                  <li className="flex items-start gap-3"><Check className="w-5 h-5 text-[#a5a9b3] shrink-0" />{lang === 'vi' ? 'Quyền lợi Android + iOS' : 'Android + iOS benefits'}</li>
                  <li className="flex items-start gap-3"><Check className="w-5 h-5 text-[#a5a9b3] shrink-0" />{lang === 'vi' ? 'Tối ưu Store Listing' : 'ASO Optimization'}</li>
                  <li className="flex items-start gap-3"><Check className="w-5 h-5 text-[#a5a9b3] shrink-0" />{lang === 'vi' ? 'Hỗ trợ lỗi submit' : 'Submission error support'}</li>
                </ul>
              </div>
              <button
                onClick={() => selectPackage("combo", 4000000, "Combo Dual Store")}
                className="w-full bg-[#f5f5f7] hover:bg-white text-[#1d1d1f] py-3 rounded-full text-[15px] font-medium transition-colors"
              >
                {t.btn_select}
              </button>
            </div>

            {/* Card 4 */}
            <div data-tilt="7" className="deal-card bg-white rounded-[24px] p-8 flex flex-col justify-between shadow-[0_4px_24px_rgba(0,0,0,0.04)]">
              <div>
                <h3 className="text-[28px] font-semibold tracking-tight text-[#1d1d1f] mb-1">Pro</h3>
                <p className="text-[15px] text-[#5f636e] font-medium mb-8">Full Support</p>
                <div className="flex items-end gap-2 mb-8">
                  <div className="text-3xl font-semibold text-[#1d1d1f] tracking-tight">{lang === 'vi' ? '6.5M' : '$270'}</div>
                  <div className="text-[17px] font-medium text-[#5f636e] line-through mb-1">{lang === 'vi' ? '8.5M' : '$354'}</div>
                </div>
                <ul className="space-y-4 mb-8 text-[15px] text-[#1d1d1f]">
                  <li className="flex items-start gap-3"><Check className="w-5 h-5 text-[#5f636e] shrink-0" />{lang === 'vi' ? 'App có Login, Social' : 'App with Login, Social'}</li>
                  <li className="flex items-start gap-3"><Check className="w-5 h-5 text-[#5f636e] shrink-0" />{lang === 'vi' ? 'Soát lỗi chuyên sâu' : 'Deep bug inspection'}</li>
                  <li className="flex items-start gap-3"><Check className="w-5 h-5 text-[#5f636e] shrink-0" />{lang === 'vi' ? 'Bao xử lý reject 3 vòng' : 'Covers up to 3 rejections'}</li>
                  <li className="flex items-start gap-3"><X className="w-5 h-5 text-[#5f636e] shrink-0" />{lang === 'vi' ? 'Không bao gồm bảo trì 1 tháng' : 'Does not include 1-month maintenance'}</li>
                </ul>
              </div>
              <button
                onClick={() => selectPackage("pro", 6500000, "Pro Full Support")}
                className="w-full bg-[#f5f5f7] hover:bg-[#e8e8ed] text-[#1d1d1f] py-3 rounded-full text-[15px] font-medium transition-colors"
              >
                {t.btn_select}
              </button>
            </div>
          </div>

          <div className="text-center mt-24 mb-16">
            <SectionTitle text={lang === 'vi' ? 'Dịch vụ *phát triển*' : 'Development *services*'} />
            <p className="section-lead">
              {lang === 'vi' ? 'Bên cạnh xuất bản App, chúng tôi cung cấp dịch vụ Lập trình phần mềm toàn diện.' : 'Besides App Publishing, we provide full software development services.'}
            </p>
          </div>

          <div data-deal className="deal-grid grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div data-tilt="7" className="deal-card bg-white rounded-[24px] p-8 flex flex-col justify-between shadow-[0_4px_24px_rgba(0,0,0,0.04)]">
              <div>
                <h3 className="text-[28px] font-semibold tracking-tight text-[#1d1d1f] mb-1">{lang === 'vi' ? 'Website' : 'Web App'}</h3>
                <p className="text-[15px] text-[#5f636e] font-medium mb-8">{lang === 'vi' ? 'Thiết kế hiện đại' : 'Modern Design'}</p>
                <div className="flex items-end gap-2 mb-8">
                  <div className="text-3xl font-semibold text-[#1d1d1f] tracking-tight">{lang === 'vi' ? 'Từ 2.5M' : '$104 – $229'}</div>
                </div>
                <ul className="space-y-4 mb-8 text-[15px] text-[#1d1d1f]">
                  <li className="flex items-start gap-3"><Check className="w-5 h-5 text-[#5f636e] shrink-0" />{lang === 'vi' ? 'Landing Page Bán Hàng' : 'Landing Page'}</li>
                  <li className="flex items-start gap-3"><Check className="w-5 h-5 text-[#5f636e] shrink-0" />{lang === 'vi' ? 'Web Doanh Nghiệp (SEO)' : 'Corporate Web (SEO)'}</li>
                  <li className="flex items-start gap-3"><Check className="w-5 h-5 text-[#5f636e] shrink-0" />{lang === 'vi' ? 'Web Thương Mại Điện Tử' : 'E-commerce Web'}</li>
                </ul>
              </div>
              <button
                onClick={() => scrollToSection("calculator")}
                className="w-full bg-[#f5f5f7] hover:bg-[#e8e8ed] text-[#1d1d1f] py-3 rounded-full text-[15px] font-medium transition-colors"
              >
                {t.btn_select}
              </button>
            </div>

            <div data-tilt="7" className="deal-card bg-white rounded-[24px] p-8 flex flex-col justify-between shadow-[0_4px_24px_rgba(0,0,0,0.04)]">
              <div>
                <h3 className="text-[28px] font-semibold tracking-tight text-[#1d1d1f] mb-1">{lang === 'vi' ? 'Mobile App' : 'Mobile App'}</h3>
                <p className="text-[15px] text-[#5f636e] font-medium mb-8">{lang === 'vi' ? 'iOS & Android' : 'iOS & Android'}</p>
                <div className="flex items-end gap-2 mb-8">
                  <div className="text-3xl font-semibold text-[#1d1d1f] tracking-tight">{lang === 'vi' ? 'Từ 20.0M' : '$833 – $1,458'}</div>
                </div>
                <ul className="space-y-4 mb-8 text-[15px] text-[#1d1d1f]">
                  <li className="flex items-start gap-3"><Check className="w-5 h-5 text-[#5f636e] shrink-0" />{lang === 'vi' ? 'App Bán Hàng/Booking' : 'Shopping/Booking App'}</li>
                  <li className="flex items-start gap-3"><Check className="w-5 h-5 text-[#5f636e] shrink-0" />{lang === 'vi' ? 'App Mạng Xã Hội/Ví' : 'Social/Wallet App'}</li>
                  <li className="flex items-start gap-3"><Check className="w-5 h-5 text-[#5f636e] shrink-0" />{lang === 'vi' ? 'App Quản Trị Nội Bộ' : 'Enterprise Mgmt App'}</li>
                </ul>
              </div>
              <button
                onClick={() => scrollToSection("calculator")}
                className="w-full bg-[#f5f5f7] hover:bg-[#e8e8ed] text-[#1d1d1f] py-3 rounded-full text-[15px] font-medium transition-colors"
              >
                {t.btn_select}
              </button>
            </div>

            <div data-tilt="7" className="deal-card deal-card--dark bg-[#1d1d1f] rounded-[24px] p-8 flex flex-col justify-between shadow-[0_4px_24px_rgba(0,0,0,0.08)] relative">
              <div className="absolute top-7 right-6 md:top-6 md:right-8 text-[#f5f5f7] text-[12px] md:text-[13px] font-medium px-3 py-1 bg-white/12 rounded-full">
                {lang === 'vi' ? 'Doanh nghiệp' : 'Enterprise'}
              </div>
              <div>
                <h3 className="text-2xl md:text-[28px] leading-tight font-semibold tracking-tight text-[#f5f5f7] mb-1">CRM</h3>
                <p className="text-[15px] text-[#a5a9b3] font-medium mb-8">{lang === 'vi' ? 'Hệ thống Quản trị' : 'Management System'}</p>
                <div className="flex items-end gap-2 mb-8">
                  <div className="text-3xl font-semibold text-[#f5f5f7] tracking-tight">{lang === 'vi' ? 'Từ 15.0M' : '$625 – $1,041'}</div>
                </div>
                <ul className="space-y-4 mb-8 text-[15px] text-[#f5f5f7]">
                  <li className="flex items-start gap-3"><Check className="w-5 h-5 text-[#a5a9b3] shrink-0" />{lang === 'vi' ? 'CRM Quản Lý Bán Hàng' : 'Sales CRM'}</li>
                  <li className="flex items-start gap-3"><Check className="w-5 h-5 text-[#a5a9b3] shrink-0" />{lang === 'vi' ? 'ERP Mini Đa Nền Tảng' : 'Multi-platform Mini ERP'}</li>
                  <li className="flex items-start gap-3"><Check className="w-5 h-5 text-[#a5a9b3] shrink-0" />{lang === 'vi' ? 'Bảo mật & Phân quyền đa cấp' : 'Security & Multi-level roles'}</li>
                </ul>
              </div>
              <button
                onClick={() => scrollToSection("calculator")}
                className="w-full bg-[#f5f5f7] hover:bg-white text-[#1d1d1f] py-3 rounded-full text-[15px] font-medium transition-colors"
              >
                {t.btn_select}
              </button>
            </div>

            <div data-tilt="7" className="deal-card bg-white rounded-[24px] p-8 flex flex-col justify-between shadow-[0_4px_24px_rgba(0,0,0,0.04)]">
              <div>
                <h3 className="text-[28px] font-semibold tracking-tight text-[#1d1d1f] mb-1">{lang === 'vi' ? 'Giải pháp AI' : 'AI Solutions'}</h3>
                <p className="text-[15px] text-[#5f636e] font-medium mb-8">{lang === 'vi' ? 'Cho doanh nghiệp & tổ chức' : 'For businesses & organizations'}</p>
                <div className="flex items-end gap-2 mb-8">
                  <div className="text-3xl font-semibold text-[#1d1d1f] tracking-tight">{lang === 'vi' ? 'Từ 20.0M' : '$833'}</div>
                </div>
                <ul className="space-y-4 mb-8 text-[15px] text-[#1d1d1f]">
                  <li className="flex items-start gap-3"><Check className="w-5 h-5 text-[#5f636e] shrink-0" />{lang === 'vi' ? 'Khảo sát & tư vấn ứng dụng AI' : 'AI use-case assessment'}</li>
                  <li className="flex items-start gap-3"><Check className="w-5 h-5 text-[#5f636e] shrink-0" />{lang === 'vi' ? 'Tự động hóa quy trình vận hành' : 'Operations automation'}</li>
                  <li className="flex items-start gap-3"><Check className="w-5 h-5 text-[#5f636e] shrink-0" />{lang === 'vi' ? 'Tích hợp AI vào hệ thống hiện có' : 'AI integration with existing systems'}</li>
                </ul>
              </div>
              <button
                onClick={() => { setActiveTab('ai'); scrollToSection("calculator"); }}
                className="w-full bg-[#f5f5f7] hover:bg-[#e8e8ed] text-[#1d1d1f] py-3 rounded-full text-[15px] font-medium transition-colors"
              >
                {t.btn_select}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Calculator Section */}
      <section id="calculator" data-reveal className="mb-20 scroll-mt-12 relative z-10 border-t border-[#d2d2d7]/50 pt-20">
        <div className="max-w-6xl mx-auto px-4 md:px-6">
          <div className="text-center mb-16">
            <SectionTitle text={t.calc_title} />
            <p className="section-lead">{t.calc_desc}</p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
            
            {/* Left side - Selection */}
            <div className="lg:col-span-7">
              {/* Tabs */}
              <div ref={serviceTabsRef} className="service-tabs flex overflow-x-auto gap-2 pb-4 mb-4">
                {[0, 1].map(copy => (
                  <div key={copy} data-service-tab-set className="flex shrink-0 gap-2" aria-hidden={copy === 1}>
                    {[
                  { id: 'platform', label: lang === 'vi' ? 'Phát hành App' : 'App Publishing' },
                  { id: 'dev-account', label: lang === 'vi' ? 'Tài khoản Dev' : 'Dev Account' },
                  { id: 'web', label: lang === 'vi' ? 'Website' : 'Website' },
                  { id: 'app', label: lang === 'vi' ? 'Mobile App' : 'Mobile App' },
                  { id: 'crm', label: lang === 'vi' ? 'CRM Custom' : 'CRM Custom' },
                  { id: 'ai', label: lang === 'vi' ? 'Giải pháp AI' : 'AI Solutions' },
                  { id: 'film', label: lang === 'vi' ? 'Phim AI' : 'AI Film' },
                  { id: 'ads', label: 'App Growth & Ads' }
                ].map(tab => (
                  <button
                    key={`${copy}-${tab.id}`}
                    onClick={() => setActiveTab(tab.id)}
                    className={`shrink-0 px-5 py-2.5 rounded-full text-[15px] font-medium transition-all ${
                      activeTab === tab.id 
                        ? 'bg-[#1d1d1f] text-white shadow-md' 
                        : 'bg-white text-[#86868b] hover:bg-[#f5f5f7] border border-[#d2d2d7]/50'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
                  </div>
                ))}
              </div>

              {activeTab === 'platform' && (
              <div className="bg-white rounded-[24px] p-8 shadow-[0_4px_24px_rgba(0,0,0,0.04)] mb-8 animate-in fade-in slide-in-from-bottom-2 duration-300">

                <h3 className="text-[19px] font-semibold text-[#1d1d1f] mb-6 tracking-tight">{lang === 'vi' ? '1. Nền tảng' : '1. Platform'}</h3>
                <div className="space-y-4">
                  {[
                    { id: "android", name: "Basic Android", price: 1800000, fakePrice: lang === 'vi' ? "2.000.000 ₫" : "$83", desc: lang === 'vi' ? "Phát hành lên Google Play" : "Publish to Google Play" },
                    { id: "ios", name: "Basic iOS", price: 2500000, fakePrice: lang === 'vi' ? "3.000.000 ₫" : "$125", desc: lang === 'vi' ? "Phát hành lên App Store" : "Publish to App Store" },
                    { id: "combo", name: "Combo Dual Store", price: 4000000, fakePrice: lang === 'vi' ? "5.500.000 ₫" : "$229", desc: lang === 'vi' ? "Cả Google Play và App Store" : "Both Google Play and App Store" },
                    { id: "full", name: "Full Support", price: 6500000, fakePrice: lang === 'vi' ? "8.500.000 ₫" : "$354", desc: lang === 'vi' ? "Hỗ trợ toàn diện, bảo hành reject (không gồm bảo trì 1 tháng)" : "Full support, rejection warranty (1-month maintenance not included)" },
                  ].map((pkg) => (
                    <label
                      key={pkg.id}
                      className={`flex items-center p-5 rounded-[16px] cursor-pointer transition-all border ${
                        baseType === pkg.id ? "border-[#0071e3] ring-1 ring-[#0071e3] bg-[#0071e3]/5" : "border-[#d2d2d7] hover:border-[#86868b]"
                      }`}
                      onClick={(e) => {
                        e.preventDefault();
                        selectCalcBase(pkg.id, pkg.price, pkg.name);
                      }}
                    >
                      <input
                        type="radio"
                        name="calc-package"
                        checked={baseType === pkg.id}
                        readOnly
                        className="h-5 w-5 accent-[#0071e3] border-[#d2d2d7]"
                      />
                      <div className="ml-4 flex-1 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 sm:gap-4">
                        <div>
                          <div className="text-[17px] font-semibold text-[#1d1d1f] tracking-tight">{pkg.name}</div>
                          <div className="text-[13px] text-[#86868b] mt-1">{pkg.desc}</div>
                        </div>
                        <div className="flex items-center gap-2 justify-end">
                          <div className="text-[13px] font-medium text-[#86868b] line-through whitespace-nowrap">{formatMoney(Math.round(parseInt(pkg.fakePrice.replace(/[^0-9]/g, '')) * multiplier))}</div>
                          <div className="text-[17px] font-semibold text-[#1d1d1f] whitespace-nowrap">{formatMoney(Math.round(pkg.price * multiplier))}</div>
                        </div>
                      </div>
                    </label>
                  ))}
                </div>
              </div>
              )}

              {activeTab === 'dev-account' && (
                <div className="bg-white rounded-[24px] p-8 shadow-[0_4px_24px_rgba(0,0,0,0.04)] mb-8 animate-in fade-in slide-in-from-bottom-2 duration-300">
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-8">
                    <div>
                      <h3 className="text-[19px] font-semibold text-[#1d1d1f] tracking-tight">{lang === 'vi' ? 'Đăng ký tài khoản Dev' : 'Developer Account Registration'}</h3>
                      <p className="text-[13px] text-[#86868b] mt-1">{lang === 'vi' ? 'Chọn thông tin hồ sơ để nhận báo giá chính xác.' : 'Select your profile details for an accurate quote.'}</p>
                    </div>
                    <span className={`shrink-0 px-4 py-2 rounded-full text-[13px] font-semibold ${devAccountIncluded ? 'bg-[#0071e3] text-white' : 'bg-[#f5f5f7] text-[#86868b]'}`}>
                      {devAccountIncluded ? (lang === 'vi' ? 'Đã thêm vào báo giá' : 'Added to quote') : (lang === 'vi' ? 'Chọn cấu hình để báo giá' : 'Select a configuration to quote')}
                    </span>
                  </div>

                  <div className="space-y-7">
                    <div>
                      <p className="text-[14px] font-semibold text-[#1d1d1f] mb-3">{lang === 'vi' ? 'Nền tảng đăng ký' : 'Registration platform'}</p>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        {[
                          { value: 'android', label: 'Android', desc: 'Google Play Console' },
                          { value: 'ios', label: 'iOS', desc: 'Apple Developer' },
                          { value: 'both', label: 'Android + iOS', desc: lang === 'vi' ? 'Cả hai nền tảng' : 'Both platforms' },
                        ].map(option => (
                          <button key={option.value} type="button" onClick={() => { setDevAccount(prev => ({ ...prev, platform: option.value })); setDevAccountIncluded(true); }} className={`text-left p-4 rounded-[14px] border transition-all ${devAccount.platform === option.value ? 'border-[#0071e3] ring-1 ring-[#0071e3] bg-[#0071e3]/5' : 'border-[#d2d2d7] hover:border-[#86868b]'}`}>
                            <span className="block text-[15px] font-semibold text-[#1d1d1f]">{option.label}</span>
                            <span className="block text-[12px] text-[#86868b] mt-1">{option.desc}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <p className="text-[14px] font-semibold text-[#1d1d1f] mb-3">{lang === 'vi' ? 'Loại tài khoản' : 'Account type'}</p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {[
                          { value: 'individual', label: lang === 'vi' ? 'Cá nhân / Không doanh nghiệp' : 'Individual / Non-organization' },
                          { value: 'organization', label: lang === 'vi' ? 'Doanh nghiệp / Tổ chức' : 'Organization / Business' },
                        ].map(option => (
                          <button key={option.value} type="button" onClick={() => { setDevAccount(prev => ({ ...prev, accountType: option.value })); setDevAccountIncluded(true); }} className={`text-left px-4 py-3 rounded-[14px] border text-[14px] font-medium transition-all ${devAccount.accountType === option.value ? 'border-[#0071e3] ring-1 ring-[#0071e3] bg-[#0071e3]/5 text-[#0071e3]' : 'border-[#d2d2d7] text-[#1d1d1f] hover:border-[#86868b]'}`}>{option.label}</button>
                        ))}
                      </div>
                    </div>

                    {devAccount.accountType === 'organization' && [
                      { key: 'hasDuns', title: lang === 'vi' ? 'Mã D-U-N-S' : 'D-U-N-S number' },
                      { key: 'hasBusinessWebsite', title: lang === 'vi' ? 'Website doanh nghiệp phục vụ đăng ký Dev' : 'Business website for Dev registration' },
                      { key: 'hasBusinessEmail', title: lang === 'vi' ? 'Email doanh nghiệp' : 'Business email' },
                    ].map(field => (
                      <div key={field.key} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        <p className="text-[14px] font-semibold text-[#1d1d1f]">{field.title}</p>
                        <div className="grid grid-cols-2 gap-2 sm:w-56">
                          {[
                            { value: 'yes', label: lang === 'vi' ? 'Có' : 'Yes' },
                            { value: 'no', label: lang === 'vi' ? 'Chưa có' : 'No' },
                          ].map(option => (
                            <button key={option.value} type="button" onClick={() => { setDevAccount(prev => ({ ...prev, [field.key]: option.value })); setDevAccountIncluded(true); }} className={`px-3 py-2 rounded-full border text-[13px] font-medium transition-all ${devAccount[field.key as keyof typeof devAccount] === option.value ? 'border-[#0071e3] bg-[#0071e3] text-white' : 'border-[#d2d2d7] text-[#86868b] hover:border-[#86868b]'}`}>{option.label}</button>
                          ))}
                        </div>
                      </div>
                    ))}

                    <div className="rounded-[16px] bg-[#f5f5f7] p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                      <div>
                        <p className="text-[14px] font-semibold text-[#1d1d1f]">{lang === 'vi' ? 'Chi phí đăng ký dự kiến' : 'Estimated registration cost'}</p>
                        {devAccount.accountType === 'organization' && devAccountSupportTotal > 0 && (
                          <p className="text-[12px] text-[#86868b] mt-1">{lang === 'vi' ? `Đã gồm ${formatMoney(devAccountSupportTotal)} phí hỗ trợ hồ sơ còn thiếu.` : `Includes ${formatMoney(devAccountSupportTotal)} for missing business profile support.`}</p>
                        )}
                      </div>
                      <span className="text-[22px] font-semibold text-[#0071e3] whitespace-nowrap">{formatMoney(Math.round(devAccountTotal * multiplier))}</span>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'web' && (
              <div className="bg-white rounded-[24px] p-8 shadow-[0_4px_24px_rgba(0,0,0,0.04)] mb-8 animate-in fade-in slide-in-from-bottom-2 duration-300">
                <h3 className="text-[19px] font-semibold text-[#1d1d1f] mb-6 tracking-tight">{lang === 'vi' ? 'Lập trình Website' : 'Website Development'}</h3>
                <div className="space-y-4">
                  {Object.entries(devServices).filter(([_, s]) => s.category === 'web').map(([key, service]) => (
                    <label
                      key={key}
                      className={`flex items-center p-5 rounded-[16px] cursor-pointer transition-all border ${
                        service.selected ? "border-[#0071e3] ring-1 ring-[#0071e3] bg-[#0071e3]/5" : "border-[#d2d2d7] hover:border-[#86868b]"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={service.selected}
                        onChange={() => toggleDevService(key as keyof typeof devServices)}
                        className="h-5 w-5 accent-[#0071e3] rounded-[4px] border-[#d2d2d7]"
                      />
                      <div className="ml-4 flex-1 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 sm:gap-4">
                        <div>
                          <div className="text-[17px] font-semibold text-[#1d1d1f] tracking-tight">{lang === 'vi' ? service.name : service.enName}</div>
                          <div className="text-[13px] text-[#86868b] mt-1">{lang === 'vi' ? service.desc : service.enDesc}</div>
                        </div>
                        <div className="flex items-center gap-2 justify-end">
                          {service.fakePrice && <div className="text-[13px] font-medium text-[#86868b] line-through whitespace-nowrap">{lang === 'vi' ? formatMoney(Math.round(parseInt(service.fakePrice.replace(/[^0-9]/g, '')) * multiplier)) : `$${Math.round(parseInt(service.fakePrice.replace(/[^0-9]/g, '')) * multiplier / 24000)}`}</div>}
                          <div className="text-[17px] font-semibold text-[#1d1d1f] whitespace-nowrap">{new Intl.NumberFormat(lang === 'en' ? 'en-US' : 'vi-VN', {style: 'currency', currency: lang === 'en' ? 'USD' : 'VND', maximumFractionDigits: 0}).format(lang === 'en' ? Math.round(service.price * multiplier) / 24000 : Math.round(service.price * multiplier))}</div>
                        </div>
                      </div>
                    </label>
                  ))}
                </div>
              </div>
              )}

              {activeTab === 'app' && (
              <div className="bg-white rounded-[24px] p-8 shadow-[0_4px_24px_rgba(0,0,0,0.04)] mb-8 animate-in fade-in slide-in-from-bottom-2 duration-300">
                <h3 className="text-[19px] font-semibold text-[#1d1d1f] mb-6 tracking-tight">{lang === 'vi' ? 'Lập trình Mobile App' : 'Mobile App Development'}</h3>
                <div className="space-y-4">
                  {Object.entries(devServices).filter(([_, s]) => s.category === 'app').map(([key, service]) => (
                    <label
                      key={key}
                      className={`flex items-center p-5 rounded-[16px] cursor-pointer transition-all border ${
                        service.selected ? "border-[#0071e3] ring-1 ring-[#0071e3] bg-[#0071e3]/5" : "border-[#d2d2d7] hover:border-[#86868b]"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={service.selected}
                        onChange={() => toggleDevService(key as keyof typeof devServices)}
                        className="h-5 w-5 accent-[#0071e3] rounded-[4px] border-[#d2d2d7]"
                      />
                      <div className="ml-4 flex-1 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 sm:gap-4">
                        <div>
                          <div className="text-[17px] font-semibold text-[#1d1d1f] tracking-tight">{lang === 'vi' ? service.name : service.enName}</div>
                          <div className="text-[13px] text-[#86868b] mt-1">{lang === 'vi' ? service.desc : service.enDesc}</div>
                        </div>
                        <div className="flex items-center gap-2 justify-end">
                          <div className="text-[13px] font-medium text-[#86868b] line-through whitespace-nowrap">{lang === 'vi' ? formatMoney(Math.round(parseInt(service.fakePrice.replace(/[^0-9]/g, '')) * multiplier)) : `$${Math.round(parseInt(service.fakePrice.replace(/[^0-9]/g, '')) * multiplier / 24000)}`}</div>
                          <div className="text-[17px] font-semibold text-[#1d1d1f] whitespace-nowrap">{new Intl.NumberFormat(lang === 'en' ? 'en-US' : 'vi-VN', {style: 'currency', currency: lang === 'en' ? 'USD' : 'VND', maximumFractionDigits: 0}).format(lang === 'en' ? Math.round(service.price * multiplier) / 24000 : Math.round(service.price * multiplier))}</div>
                        </div>
                      </div>
                    </label>
                  ))}
                </div>
              </div>
              )}

              {(activeTab === 'crm' || activeTab === 'ai' || activeTab === 'ads' || activeTab === 'film') && (
              <div className="bg-white rounded-[24px] p-8 shadow-[0_4px_24px_rgba(0,0,0,0.04)] mb-8 animate-in fade-in slide-in-from-bottom-2 duration-300">
                <h3 className="text-[19px] font-semibold text-[#1d1d1f] mb-2 tracking-tight">{activeTab === 'ai' ? (lang === 'vi' ? 'Tư vấn & Triển khai AI' : 'AI Consulting & Implementation') : activeTab === 'film' ? (lang === 'vi' ? 'Sản xuất Phim AI' : 'AI Film Production') : activeTab === 'ads' ? 'App Growth & Ads' : (lang === 'vi' ? 'Hệ thống CRM Custom' : 'Custom CRM System')}</h3>
                {activeTab === 'film' && <p className="text-[13px] text-[#86868b] mb-6">{lang === 'vi' ? 'Mỗi gói đã gồm 2 vòng chỉnh sửa và bàn giao MP4 1080p. Có thể chọn nhiều gói cùng lúc.' : 'Each package includes 2 revision rounds and 1080p MP4 delivery. You can combine several packages.'}</p>}
                {activeTab === 'ads' && <p className="text-[13px] text-[#86868b] mb-6">{lang === 'vi' ? 'Phí dịch vụ quản lý quảng cáo; chưa bao gồm ngân sách quảng cáo thanh toán trực tiếp cho Meta/TikTok.' : 'Advertising management service fee; Meta/TikTok ad spend is paid separately.'}</p>}
                <div className="space-y-4">
                  {Object.entries(devServices).filter(([_, s]) => s.category === activeTab).map(([key, service]) => (
                    <label
                      key={key}
                      className={`flex items-center p-5 rounded-[16px] cursor-pointer transition-all border ${
                        service.selected ? "border-[#0071e3] ring-1 ring-[#0071e3] bg-[#0071e3]/5" : "border-[#d2d2d7] hover:border-[#86868b]"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={service.selected}
                        onChange={() => toggleDevService(key as keyof typeof devServices)}
                        className="h-5 w-5 accent-[#0071e3] rounded-[4px] border-[#d2d2d7]"
                      />
                      <div className="ml-4 flex-1 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 sm:gap-4">
                        <div>
                          <div className="text-[17px] font-semibold text-[#1d1d1f] tracking-tight">{lang === 'vi' ? service.name : service.enName}</div>
                          <div className="text-[13px] text-[#86868b] mt-1">{lang === 'vi' ? service.desc : service.enDesc}</div>
                        </div>
                        <div className="flex items-center gap-2 justify-end">
                          {service.fakePrice && <div className="text-[13px] font-medium text-[#86868b] line-through whitespace-nowrap">{lang === 'vi' ? formatMoney(Math.round(parseInt(service.fakePrice.replace(/[^0-9]/g, '')) * multiplier)) : `$${Math.round(parseInt(service.fakePrice.replace(/[^0-9]/g, '')) * multiplier / 24000)}`}</div>}
                          <div className="text-[17px] font-semibold text-[#1d1d1f] whitespace-nowrap">{new Intl.NumberFormat(lang === 'en' ? 'en-US' : 'vi-VN', {style: 'currency', currency: lang === 'en' ? 'USD' : 'VND', maximumFractionDigits: 0}).format(lang === 'en' ? Math.round(service.price * multiplier) / 24000 : Math.round(service.price * multiplier))}</div>
                        </div>
                      </div>
                    </label>
                  ))}
                </div>
              </div>
              )}

              <div className="bg-white rounded-[24px] p-8 shadow-[0_4px_24px_rgba(0,0,0,0.04)] mb-8">
                <h3 className="text-[19px] font-semibold text-[#1d1d1f] mb-6 tracking-tight">{lang === 'vi' ? 'Tiện ích bổ sung (Dịch vụ đi kèm)' : 'Add-ons (Accompanied Services)'}</h3>
                <div className="space-y-4">
                  {Object.entries(addons)
                    .filter(([_, addon]) => addon.categories?.includes(activeTab))
                    .map(([key, addon]) => {
                    if ((key === "androidTester600" || key === "androidTester800") && baseType === "ios") return null;
                    return (
                      <label
                        key={key}
                        className={`flex items-center p-5 rounded-[16px] cursor-pointer transition-all border ${
                          addon.selected ? "border-[#0071e3] ring-1 ring-[#0071e3] bg-[#0071e3]/5" : "border-[#d2d2d7] hover:border-[#86868b]"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={addon.selected}
                          onChange={() => toggleAddon(key as keyof typeof addons)}
                          className="h-5 w-5 accent-[#0071e3] rounded-[4px] border-[#d2d2d7]"
                        />
                        <div className="ml-4 flex-1 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 sm:gap-4">
                          <div>
                            <div className="text-[17px] font-medium text-[#1d1d1f] tracking-tight">{lang === 'vi' ? addon.name : (addon as any).enName || addon.name}</div>
                            {(addon as any).desc && (
                              <div className="text-[13px] text-[#86868b] mt-1">{lang === 'vi' ? (addon as any).desc : (addon as any).enDesc}</div>
                            )}
                          </div>
                          <div className="flex items-center gap-2 justify-end">
                            <div className="text-[12px] text-[#86868b] line-through whitespace-nowrap">{lang === 'vi' ? formatMoney(Math.round(parseInt(addon.fakePrice.replace(/[^0-9]/g, '')) * multiplier)) : `$${Math.round(parseInt(addon.fakePrice.replace(/[^0-9]/g, '')) * multiplier / 24000)}`}</div>
                            <div className="font-medium text-[#1d1d1f] whitespace-nowrap">{formatMoney(Math.round(addon.price * multiplier))}</div>
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Message Template Display moved here instead of separate section */}
              <div className="bg-white rounded-[24px] p-8 shadow-[0_4px_24px_rgba(0,0,0,0.04)]">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-[17px] font-semibold text-[#1d1d1f] tracking-tight">{lang === 'vi' ? 'Bản xem trước báo giá' : 'Quote Preview'}</h3>
                </div>
                <textarea
                  readOnly
                  value={quoteTemplate}
                  className="w-full h-80 bg-[#f5f5f7] border-none rounded-[12px] p-5 text-[14px] font-mono text-[#1d1d1f]/80 focus:outline-none resize-none"
                />
              </div>
            </div>

            {/* Right side - Summary */}
            <div className="lg:col-span-5 relative">

              {/* Multiplier Block */}
              <div className="bg-white rounded-[24px] p-6 shadow-[0_4px_24px_rgba(0,0,0,0.04)] mb-6 border border-[#d2d2d7]/40">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-widest text-[#0071e3] mb-1">{lang === 'vi' ? 'Phân Khúc Định Giá' : 'Pricing Segment'}</p>
                    <p className="text-[17px] font-semibold text-[#1d1d1f] tracking-tight">{lang === 'vi' ? 'Hệ số nhân giá' : 'Price Multiplier'}</p>
                  </div>
                  <span className="text-[13px] font-semibold px-3 py-1.5 rounded-full bg-[#0071e3] text-white whitespace-nowrap">
                    {multiplierMode === 'custom' ? `${lang === 'vi' ? 'Tự chọn' : 'Custom'} ×${multiplier.toFixed(1)}` : `×${multiplier.toFixed(1)}`}
                  </span>
                </div>

                {/* Presets */}
                <div className="grid grid-cols-3 gap-2 mb-5">
                  {([
                    { key: 'student', label: 'Student', value: 1.0 },
                    { key: 'freelancer', label: 'Freelancer', value: 1.8 },
                    { key: 'agency', label: 'Agency', value: 3.0 },
                  ] as const).map(preset => (
                    <button
                      key={preset.key}
                      onClick={() => { setMultiplierMode(preset.key); setMultiplier(preset.value); }}
                      className={`py-2 rounded-[10px] text-[13px] font-medium transition-all border ${
                        multiplierMode === preset.key
                          ? 'bg-[#1d1d1f] text-white border-[#1d1d1f]'
                          : 'bg-[#f5f5f7] text-[#86868b] border-transparent hover:border-[#86868b]'
                      }`}
                    >
                      {preset.label}<br/><span className="text-[11px] opacity-70">×{preset.value.toFixed(1)}</span>
                    </button>
                  ))}
                </div>

                {/* Custom Slider */}
                <div>
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-[13px] text-[#86868b]">{lang === 'vi' ? 'Tùy chỉnh hệ số nhân:' : 'Custom multiplier:'}</span>
                    <span className="text-[17px] font-semibold text-[#0071e3]">×{multiplier.toFixed(1)}</span>
                  </div>
                  <input
                    type="range"
                    min="1.0"
                    max="5.0"
                    step="0.1"
                    value={multiplier}
                    onChange={e => { setMultiplier(parseFloat(e.target.value)); setMultiplierMode('custom'); }}
                    className="w-full h-1.5 rounded-full appearance-none cursor-pointer accent-[#0071e3] bg-[#e5e5ea]"
                  />
                  <div className="flex justify-between mt-1.5">
                    <span className="text-[11px] font-medium text-[#86868b] uppercase tracking-wider">{lang === 'vi' ? 'Sàn (×1.0)' : 'Floor (×1.0)'}</span>
                    <span className="text-[11px] font-medium text-[#86868b] uppercase tracking-wider">×3.0</span>
                    <span className="text-[11px] font-medium text-[#86868b] uppercase tracking-wider">{lang === 'vi' ? 'Cao cấp (×5.0)' : 'Premium (×5.0)'}</span>
                  </div>
                </div>
              </div>
              <div className="bg-[#1d1d1f] rounded-[24px] p-8 sticky top-[64px] max-h-[calc(100vh-80px)] overflow-y-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:'none'] [scrollbar-width:'none'] shadow-2xl text-[#f5f5f7]">
                <h3 className="text-[13px] font-semibold tracking-wider text-[#86868b] uppercase mb-8">{t.sum_title}</h3>
                
                <div className="space-y-5 text-[15px] mb-8 pb-8 border-b border-white/10">
                  {(devAccountIncluded || baseName || (activeDevServices.length === 0 && activeFilmServices.length === 0)) && (
                  <div className="flex justify-between items-start">
                    <span className="text-[#f5f5f7]/80">{devAccountIncluded ? (lang === 'vi' ? 'Đăng ký tài khoản Dev' : 'Developer Account Registration') : baseName}</span>
                    <span className="font-semibold">{formatMoney(devAccountIncluded ? devAccountTotal : basePrice)}</span>
                  </div>
                  )}
                  {[...activeDevServices, ...activeFilmServices].map((s, idx) => (
                    <div key={`dev-${idx}`} className="flex justify-between items-start">
                       <span className="text-[#f5f5f7]/80">{lang === 'vi' ? s.name : s.enName}</span>
                      <span className="font-semibold">+{formatMoney(s.price)}</span>
                    </div>
                  ))}
                  {activeAddons.map((addon, idx) => (
                    <div key={idx} className="flex justify-between items-start">
                       <span className="text-[#f5f5f7]/80">{lang === 'vi' ? addon.name : (addon as any).enName || addon.name}</span>
                      <span className="font-semibold">+{formatMoney(addon.price)}</span>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap justify-between items-end gap-x-4 gap-y-1 mb-6">
                  <span className="text-[19px] font-medium tracking-tight whitespace-nowrap">{lang === 'vi' ? 'Tổng cộng' : 'Total'}</span>
                  <span className="text-[32px] leading-[1.15] sm:text-4xl font-semibold tracking-tight whitespace-nowrap">{formatMoney(total)}</span>
                </div>

                <div className="bg-white rounded-[16px] p-5 mb-10 flex flex-col items-center text-center">
                  <p className="text-[13px] font-semibold text-[#86868b] uppercase tracking-wider mb-3">{lang === 'vi' ? 'Quét mã tạm ứng (50%)' : 'Deposit QR Code (50%)'}</p>
                  <div className="bg-[#f5f5f7] p-2 rounded-[12px] mb-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img 
                      src={qrUrl} 
                      alt="QR Tạm ứng" 
                      className="w-40 h-40 rounded-[8px]" 
                    />
                  </div>
                  <p className="text-[#1d1d1f] font-semibold text-[15px] mb-2">{lang === 'vi' ? 'Số tiền cần ck:' : 'Amount to transfer:'} <span className="text-[#0071e3] text-[17px]">{formatMoney(total / 2)}</span></p>
                  <p className="text-[#1d1d1f] font-semibold text-[15px]">TPBank - {lang === 'vi' ? 'LÊ MINH QUANG' : 'LE MINH QUANG'}</p>
                  <p className="text-[#1d1d1f] text-[14px] font-mono mt-0.5">10387412607</p>
                </div>

                <div className="space-y-4">
                  <div className="flex flex-col gap-3">
                    <input
                      type="email"
                      placeholder={lang === 'vi' ? "Nhập email để nhận báo giá..." : t.input_email}
                      value={clientEmail}
                      onChange={(e) => setClientEmail(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          sendEmail();
                        }
                      }}
                      className="bg-white/10 border border-white/20 focus:border-white rounded-full px-5 py-4 text-[15px] text-white placeholder:text-white/50 outline-none transition-colors w-full"
                    />
                    <button
                      onClick={sendEmail}
                      disabled={isSending}
                      className="bg-white hover:bg-[#f5f5f7] disabled:opacity-50 disabled:cursor-not-allowed px-6 py-4 rounded-full text-[15px] font-semibold transition-colors w-full shadow-[0_2px_8px_rgba(0,0,0,0.08)]"
                    >
                      <span className="bg-gradient-to-r from-[#022640] to-[#5786AB] bg-clip-text text-transparent">
                        {isSending ? t.btn_sending : t.btn_send_email}
                      </span>
                    </button>
                  </div>

                  <button
                    onClick={copyFormQuote}
                    className="w-full bg-white/10 hover:bg-white/20 text-white py-4 rounded-full text-[15px] font-medium transition-colors flex items-center justify-center gap-2"
                  >
                    {isCopied ? t.btn_copied : t.btn_copy}
                  </button>

                  <a
                    href="https://zalo.me/0387412607"
                    onClick={handleZaloClick}
                    className="w-full bg-white hover:bg-[#f5f5f7] py-4 rounded-full text-[15px] font-semibold transition-colors flex items-center justify-center gap-2 mt-4 shadow-[0_2px_8px_rgba(0,0,0,0.08)]"
                  >
                    <img src="/zaloicon.jpg" alt="Zalo" className="w-6 h-6 object-cover" />
                    <span className="bg-gradient-to-r from-[#022640] to-[#5786AB] bg-clip-text text-transparent">
                      {t.btn_zalo}
                    </span>
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>



      {/* Extra Costs & Notes (Unified) */}
      <section data-reveal className="py-20 border-t border-[#d2d2d7]/50 bg-white">
        <div className="max-w-6xl mx-auto px-4 md:px-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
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
                      <div className="text-[13px] font-medium whitespace-nowrap text-[#5f636e] bg-[#e8e8ed] px-3 py-1 rounded-full">{lang === 'vi' ? 'Khách trả' : 'Client pays'}</div>
                    </div>
                  </div>
                  <div className="flex justify-between items-start gap-4 pb-6 border-b border-[#d2d2d7]/50">
                    <div>
                      <div className="text-[17px] font-semibold text-[#1d1d1f] mb-1">{lang === 'vi' ? 'Credit model AI cao cấp' : 'Premium AI model credits'}</div>
                      <div className="text-[14px] text-[#5f636e]">{lang === 'vi' ? 'Khi khách yêu cầu model/độ phân giải 4K riêng' : 'When a specific model or 4K output is requested'}</div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-[17px] font-semibold text-[#1d1d1f] mb-1">{lang === 'vi' ? 'Theo lượng dùng' : 'Pay as you go'}</div>
                      <div className="text-[13px] font-medium whitespace-nowrap text-[#5f636e] bg-[#e8e8ed] px-3 py-1 rounded-full">{lang === 'vi' ? 'Tùy nhu cầu' : 'As needed'}</div>
                    </div>
                  </div>
                  <div className="flex justify-between items-start gap-4">
                    <div>
                      <div className="text-[17px] font-semibold text-[#1d1d1f] mb-1">{lang === 'vi' ? 'Diễn viên / giọng đọc người thật' : 'Real actors / voice talent'}</div>
                      <div className="text-[14px] text-[#5f636e]">{lang === 'vi' ? 'Thuê ngoài nếu cần gương mặt hoặc giọng thật' : 'Hired separately when real faces or voices are needed'}</div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-[17px] font-semibold text-[#1d1d1f] mb-1">{lang === 'vi' ? 'Báo giá riêng' : 'Quoted separately'}</div>
                      <div className="text-[13px] font-medium whitespace-nowrap text-[#5f636e] bg-[#e8e8ed] px-3 py-1 rounded-full">{lang === 'vi' ? 'Tùy nhu cầu' : 'As needed'}</div>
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
                      <div className="text-[13px] font-medium whitespace-nowrap text-[#5f636e] bg-[#e8e8ed] px-3 py-1 rounded-full">{lang === 'vi' ? 'Khách trả' : 'Client pays'}</div>
                    </div>
                  </div>
                  <div className="flex justify-between items-start pb-6 border-b border-[#d2d2d7]/50">
                    <div>
                      <div className="text-[17px] font-semibold text-[#1d1d1f] mb-1">{lang === 'vi' ? 'Hạ tầng Cloud Hosting / VPS' : 'Cloud Hosting / VPS'}</div>
                      <div className="text-[14px] text-[#5f636e]">{lang === 'vi' ? 'Máy chủ lưu trữ mã nguồn Website, cơ sở' : 'Server for website source code, database'}<br/>{lang === 'vi' ? 'dữ liệu và vận hành cổng APIs' : 'and API gateway operations'}</div>
                    </div>
                    <div className="text-right">
                      <div className="text-[17px] font-semibold text-[#1d1d1f] mb-1">{lang === 'vi' ? 'Từ 1.200.000đ/năm' : 'From $50/year'}</div>
                      <div className="text-[13px] font-medium whitespace-nowrap text-[#5f636e] bg-[#e8e8ed] px-3 py-1 rounded-full">{lang === 'vi' ? 'Khách trả' : 'Client pays'}</div>
                    </div>
                  </div>
                  <div className="flex justify-between items-start">
                    <div>
                      <div className="text-[17px] font-semibold text-[#1d1d1f] mb-1">{lang === 'vi' ? 'Phí tích hợp API thương mại' : 'Commercial API Integration'}</div>
                      <div className="text-[14px] text-[#5f636e]">{lang === 'vi' ? 'Các dịch vụ gửi OTP SMS, AI ChatGPT,' : 'Services for SMS OTP, AI ChatGPT,'}<br/>{lang === 'vi' ? 'Bản đồ định vị Google Maps API cao cấp' : 'Premium Google Maps API tracking'}</div>
                    </div>
                    <div className="text-right">
                      <div className="text-[17px] font-semibold text-[#1d1d1f] mb-1">{lang === 'vi' ? 'Theo thực tế' : 'Actual usage'}</div>
                      <div className="text-[13px] font-medium whitespace-nowrap text-[#8a5a00] bg-[#f59e0b]/15 px-3 py-1 rounded-full">{lang === 'vi' ? 'Lượng dùng' : 'Pay as you go'}</div>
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
                      <div className="text-[17px] font-semibold text-[#1d1d1f] mb-1">25 USD</div>
                      <div className="text-[13px] font-medium whitespace-nowrap text-[#5f636e] bg-[#e8e8ed] px-3 py-1 rounded-full">{lang === 'vi' ? 'Khách trả' : 'Client pays'}</div>
                    </div>
                  </div>
                  <div className="flex justify-between items-start gap-4 pb-6 border-b border-[#d2d2d7]/50">
                    <div>
                      <div className="text-[17px] font-semibold text-[#1d1d1f] mb-1">Apple Developer Program</div>
                      <div className="text-[14px] text-[#5f636e]">{lang === 'vi' ? 'Phí duy trì hàng năm thu bởi Apple' : 'Annual maintenance fee charged by Apple'}</div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-[17px] font-semibold text-[#1d1d1f] mb-1">{lang === 'vi' ? '99 USD/năm' : '99 USD/year'}</div>
                      <div className="text-[13px] font-medium whitespace-nowrap text-[#5f636e] bg-[#e8e8ed] px-3 py-1 rounded-full">{lang === 'vi' ? 'Khách trả' : 'Client pays'}</div>
                    </div>
                  </div>
                  <div className="flex justify-between items-start gap-4 pb-6 border-b border-[#d2d2d7]/50">
                    <div>
                      <div className="text-[17px] font-semibold text-[#1d1d1f] mb-1">{lang === 'vi' ? 'Domain chứa Privacy Policy' : 'Domain with Privacy Policy'}</div>
                      <div className="text-[14px] text-[#5f636e]">{lang === 'vi' ? 'Website hiển thị thông tin quyền riêng tư' : 'Website displaying privacy policy information'}</div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-[17px] font-semibold text-[#1d1d1f] mb-1">{lang === 'vi' ? 'Tự trang bị' : 'Self-provided'}</div>
                      <div className="text-[13px] font-medium whitespace-nowrap text-[#5f636e] bg-[#e8e8ed] px-3 py-1 rounded-full">{lang === 'vi' ? 'Miễn phí nếu có sẵn' : 'Free if available'}</div>
                    </div>
                  </div>
                  <div className="flex justify-between items-start gap-4">
                    <div>
                      <div className="text-[17px] font-semibold text-[#1d1d1f] mb-1">{lang === 'vi' ? 'Thiết kế screenshots / icon' : 'Screenshots / icon design'}</div>
                      <div className="text-[14px] text-[#5f636e]">{lang === 'vi' ? 'Hình ảnh quảng bá chuẩn kích thước cho Store' : 'Standard size promotional images for Store'}</div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-[17px] font-semibold text-[#1d1d1f] mb-1">{lang === 'vi' ? 'Tính riêng' : 'Priced separately'}</div>
                      <div className="text-[13px] font-medium whitespace-nowrap text-[#5f636e] bg-[#e8e8ed] px-3 py-1 rounded-full">{lang === 'vi' ? 'Tùy nhu cầu' : 'As needed'}</div>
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
                  <div className="space-y-6 text-[15px] text-[#1d1d1f] leading-relaxed">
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
                  <div className="space-y-6 text-[15px] text-[#1d1d1f] leading-relaxed">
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
                  <div className="space-y-6 text-[15px] text-[#1d1d1f] leading-relaxed">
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

      {/* Detailed Services Table */}
      <section id="services" data-reveal className="py-20 scroll-mt-12 border-t border-[#d2d2d7]/50">
        <div className="max-w-6xl mx-auto px-4 md:px-6">
          <div className="text-center mb-16">
            <SectionTitle text={lang === 'vi' ? 'Chi tiết *toàn bộ dịch vụ*' : 'Every service *in detail*'} />
            <p className="section-lead">{lang === 'vi' ? 'Danh sách đầy đủ tất cả các dịch vụ hỗ trợ đưa ứng dụng lên các kho ứng dụng, áp dụng linh hoạt theo độ phức tạp của app.' : 'Full list of app publishing support services, flexibly applied depending on app complexity.'}</p>
          </div>

          <div className="service-tabs flex overflow-x-auto gap-2 pb-4 mb-4 justify-start md:justify-center">
            {[
              { id: 'store', vi: 'Phát hành App', en: 'App Publishing' },
              { id: 'web', vi: 'Website', en: 'Website' },
              { id: 'app', vi: 'Mobile App', en: 'Mobile App' },
              { id: 'crm-ai', vi: 'CRM & AI', en: 'CRM & AI' },
              { id: 'film', vi: 'Phim AI', en: 'AI Film' },
              { id: 'dev', vi: 'Tài khoản Dev', en: 'Dev Account' },
              { id: 'ads', vi: 'Growth & Ads', en: 'Growth & Ads' },
            ].map((page) => (
              <button key={page.id} onClick={() => setActiveServicePage(page.id)} className={`shrink-0 px-5 py-2.5 rounded-full text-[14px] font-medium transition-all ${activeServicePage === page.id ? 'bg-[#1d1d1f] text-white shadow-md' : 'bg-white text-[#5f636e] border border-[#d2d2d7]/50 hover:bg-[#f5f5f7]'}`}>
                {lang === 'vi' ? page.vi : page.en}
              </button>
            ))}
          </div>

          <div className="bg-white rounded-[24px] shadow-[0_4px_24px_rgba(0,0,0,0.04)] overflow-hidden">
            <div className="max-h-[720px] overflow-auto">
              <table className="services-table w-full table-fixed text-left border-collapse">
                <colgroup>
                  <col className="w-1/3" />
                  <col className="w-1/3" />
                  <col className="w-1/3" />
                </colgroup>
                <thead className="sticky top-0 z-10 bg-[#f5f5f7] shadow-[0_1px_0_rgba(0,0,0,0.08)]">
                  <tr className="border-b border-[#d2d2d7]/50 bg-[#f5f5f7]">
                    <th className="px-6 py-5 text-[15px] font-medium text-[#5f636e]">{lang === 'vi' ? 'Gói dịch vụ' : 'Service package'}</th>
                    <th className="px-6 py-5 text-[15px] font-medium text-[#5f636e]">{lang === 'vi' ? 'Nội dung chi tiết hỗ trợ' : 'What is included'}</th>
                    <th className="px-6 py-5 text-[15px] font-medium text-[#5f636e] text-right whitespace-nowrap">{lang === 'vi' ? 'Mức giá đề xuất' : 'Suggested price'}</th>
                  </tr>
                </thead>
                <tbody className={`divide-y divide-[#d2d2d7]/30 text-[15px] ${activeServicePage === 'store' ? 'animate-in fade-in slide-in-from-right-2 duration-300' : 'hidden'}`}>
                  <tr className="hover:bg-[#f5f5f7]/30 transition-colors">
                    <td className="px-6 py-5 font-semibold text-[#1d1d1f]">{lang === 'vi' ? 'Gói Android cơ bản' : 'Basic Android Package'}</td>
                    <td className="px-6 py-5 text-[#5f636e] leading-relaxed">{lang === 'vi' ? 'Build file release .aab, kiểm tra package name, version, signing key, hỗ trợ upload Google Play, điền thông tin cơ bản' : 'Build .aab release file, check package name, version, signing key, support Google Play upload, fill basic info'}</td>
                    <td className="px-6 py-5 font-semibold text-[#1d1d1f] text-right whitespace-nowrap">{lang === 'vi' ? '1.800.000 – 3.000.000đ' : '$75 – $125'}</td>
                  </tr>
                  <tr className="hover:bg-[#f5f5f7]/30 transition-colors">
                    <td className="px-6 py-5 font-semibold text-[#1d1d1f]">{lang === 'vi' ? 'Gói iOS cơ bản' : 'Basic iOS Package'}</td>
                    <td className="px-6 py-5 text-[#5f636e] leading-relaxed">{lang === 'vi' ? 'Build .ipa, cấu hình bundle id, certificate/provisioning, TestFlight/App Store Connect, hỗ trợ submit App Store' : 'Build .ipa, configure bundle id, certificate/provisioning, TestFlight/App Store Connect, support App Store submission'}</td>
                    <td className="px-6 py-5 font-semibold text-[#1d1d1f] text-right whitespace-nowrap">{lang === 'vi' ? '1.500.000 – 3.000.000đ' : '$62 – $125'}</td>
                  </tr>
                  <tr className="hover:bg-[#f5f5f7]/30 transition-colors">
                    <td className="px-6 py-5 font-semibold text-[#1d1d1f]">{lang === 'vi' ? 'Gói Android + iOS' : 'Android + iOS Package'}</td>
                    <td className="px-6 py-5 text-[#5f636e] leading-relaxed">{lang === 'vi' ? 'Đưa app lên cả Google Play và App Store (Được tối ưu chi phí gộp, tiết kiệm hơn)' : 'Publish to both Google Play and App Store (Optimized bundled cost, more economical)'}</td>
                    <td className="px-6 py-5 font-semibold text-[#1d1d1f] text-right whitespace-nowrap">{lang === 'vi' ? '2.500.000 – 5.000.000đ' : '$104 – $208'}</td>
                  </tr>
                  <tr className="hover:bg-[#f5f5f7]/30 transition-colors">
                    <td className="px-6 py-5 font-semibold text-[#1d1d1f]">{lang === 'vi' ? 'Cung cấp 20 Tester Android (14 ngày)' : 'Provide 20 Android Testers (14 days)'}</td>
                    <td className="px-6 py-5 text-[#5f636e] leading-relaxed">{lang === 'vi' ? 'Cung cấp đủ 20 người dùng thật tham gia test kín liên tục trong 14 ngày, báo cáo bug và đáp ứng 100% điều kiện bắt buộc của Google Play cho tài khoản cá nhân mới tạo.' : 'Provide exactly 20 real users for closed testing over 14 days, bug reporting, fully meeting Google Play requirements for new personal accounts.'}</td>
                    <td className="px-6 py-5 font-semibold text-[#1d1d1f] text-right whitespace-nowrap">{lang === 'vi' ? '600.000đ – 800.000đ' : '$25 – $33'}</td>
                  </tr>
                  <tr className="hover:bg-[#f5f5f7]/30 transition-colors">
                    <td className="px-6 py-5 font-semibold text-[#1d1d1f]">{lang === 'vi' ? 'Gói xử lý reject' : 'Rejection Handling'}</td>
                    <td className="px-6 py-5 text-[#5f636e] leading-relaxed">{lang === 'vi' ? 'Xem lý do bị từ chối, tư vấn/sửa lỗi cấu hình, sửa mô tả, cấu hình quyền riêng tư, giải trình reviewer' : 'Review rejection reasons, consult/fix configuration errors, edit descriptions, privacy config, explain to reviewer'}</td>
                    <td className="px-6 py-5 font-semibold text-[#1d1d1f] text-right whitespace-nowrap">{lang === 'vi' ? '500.000 – 2.000.000đ/lần' : '$21 – $83/time'}</td>
                  </tr>
                  <tr className="hover:bg-[#f5f5f7]/30 transition-colors">
                    <td className="px-6 py-5 font-semibold text-[#1d1d1f]">{lang === 'vi' ? 'Gói full store listing' : 'Full Store Listing Package'}</td>
                    <td className="px-6 py-5 text-[#5f636e] leading-relaxed">{lang === 'vi' ? 'Viết mô tả ứng dụng, soạn từ khóa, icon, thiết kế screenshot, privacy policy cơ bản, data safety/app privacy' : 'Write app descriptions, compile keywords, icon, design screenshots, basic privacy policy, data safety/app privacy'}</td>
                    <td className="px-6 py-5 font-semibold text-[#1d1d1f] text-right whitespace-nowrap">{lang === 'vi' ? '1.500.000 – 3.500.000đ' : '$62 – $146'}</td>
                  </tr>
                  <tr className="hover:bg-[#f5f5f7]/30 transition-colors">
                    <td className="px-6 py-5 font-semibold text-[#1d1d1f]">{lang === 'vi' ? 'Gói app có đăng nhập/chat/user content' : 'App with login/chat/user content'}</td>
                    <td className="px-6 py-5 text-[#5f636e] leading-relaxed">{lang === 'vi' ? 'Cấu hình thêm bộ kiểm tra report/block/delete account, demo account, privacy policy, khai báo dữ liệu đặc thù' : 'Configure report/block/delete account flows, demo account, privacy policy, specific data declarations'}</td>
                    <td className="px-6 py-5 font-semibold text-[#1d1d1f] text-right whitespace-nowrap">{lang === 'vi' ? '4.000.000 – 8.000.000đ' : '$167 – $333'}</td>
                  </tr>
                  <tr className="hover:bg-[#f5f5f7]/30 transition-colors">
                    <td className="px-6 py-5 font-semibold text-[#1d1d1f]">{lang === 'vi' ? 'Gói app social/dating phức tạp' : 'Complex Social/Dating App'}</td>
                    <td className="px-6 py-5 text-[#5f636e] leading-relaxed">{lang === 'vi' ? 'Kiểm tra moderation, report/block, xóa tài khoản, nội dung người dùng, quyền ảnh/camera/location, hỗ trợ kháng nghị nhiều vòng reject' : 'Check moderation, report/block, delete account, user content, photo/camera/location permissions, support multiple rejection appeals'}</td>
                    <td className="px-6 py-5 font-semibold text-[#1d1d1f] text-right whitespace-nowrap">{lang === 'vi' ? '6.000.000 – 12.000.000đ' : '$250 – $500'}</td>
                  </tr>
                  <tr className="hover:bg-[#f5f5f7]/30 transition-colors">
                    <td className="px-6 py-5 font-semibold text-[#1d1d1f]">{lang === 'vi' ? 'Bảo trì store hàng tháng' : 'Monthly Store Maintenance'}</td>
                    <td className="px-6 py-5 text-[#5f636e] leading-relaxed">{lang === 'vi' ? 'Cập nhật version mới, thay đổi screenshot/mô tả theo đợt cập nhật, xử lý lỗi nhỏ từ review store' : 'Update new versions, change screenshots/descriptions per update, handle minor errors from store review'}</td>
                    <td className="px-6 py-5 font-semibold text-[#1d1d1f] text-right whitespace-nowrap">{lang === 'vi' ? '1.000.000 – 3.000.000đ/tháng' : '$42 – $125/mo'}</td>
                  </tr>
                  
                </tbody>
                <tbody className={`divide-y divide-[#d2d2d7]/30 text-[15px] ${activeServicePage === 'web' ? 'animate-in fade-in slide-in-from-right-2 duration-300' : 'hidden'}`}>
                  {/* Web Services */}
                  <tr className="bg-[#f5f5f7]/20 hover:bg-[#f5f5f7]/50 transition-colors border-t-2 border-[#d2d2d7]/50">
                    <td className="px-6 py-5 font-semibold text-[#1d1d1f]">{lang === 'vi' ? 'Website: Landing Page' : 'Website: Landing Page'}</td>
                    <td className="px-6 py-5 text-[#5f636e] leading-relaxed">{lang === 'vi' ? '1 trang đơn, tối ưu chuyển đổi UI/UX cơ bản' : 'Single page, optimized conversion, basic UI/UX'}</td>
                    <td className="px-6 py-5 font-semibold text-[#1d1d1f] text-right whitespace-nowrap">{lang === 'vi' ? '2.500.000đ – 5.500.000đ' : '$104 – $229'}</td>
                  </tr>
                  <tr className="bg-[#f5f5f7]/20 hover:bg-[#f5f5f7]/50 transition-colors">
                    <td className="px-6 py-5 font-semibold text-[#1d1d1f]">{lang === 'vi' ? 'Website: Doanh Nghiệp' : 'Website: Corporate'}</td>
                    <td className="px-6 py-5 text-[#5f636e] leading-relaxed">{lang === 'vi' ? 'Tối đa 5 trang, chuẩn SEO, Admin quản lý cơ bản' : 'Max 5 pages, SEO optimized, basic Admin panel'}</td>
                    <td className="px-6 py-5 font-semibold text-[#1d1d1f] text-right whitespace-nowrap">{lang === 'vi' ? '7.000.000đ – 12.000.000đ' : '$291 – $500'}</td>
                  </tr>
                  <tr className="bg-[#f5f5f7]/20 hover:bg-[#f5f5f7]/50 transition-colors">
                    <td className="px-6 py-5 font-semibold text-[#1d1d1f]">{lang === 'vi' ? 'Website: Thương Mại Điện Tử' : 'Website: E-commerce'}</td>
                    <td className="px-6 py-5 text-[#5f636e] leading-relaxed">{lang === 'vi' ? 'Có giỏ hàng, thanh toán online, quản lý đơn hàng & kho' : 'Shopping cart, online payment, order & inventory mgmt'}</td>
                    <td className="px-6 py-5 font-semibold text-[#1d1d1f] text-right whitespace-nowrap">{lang === 'vi' ? '18.000.000đ – 25.000.000đ' : '$750 – $1,041'}</td>
                  </tr>
                  <tr className="bg-[#f5f5f7]/20 hover:bg-[#f5f5f7]/50 transition-colors">
                    <td className="px-6 py-5 font-semibold text-[#1d1d1f]">{lang === 'vi' ? 'Website: Hệ Thống Custom' : 'Website: Custom System'}</td>
                    <td className="px-6 py-5 text-[#5f636e] leading-relaxed">{lang === 'vi' ? 'Code tay 100% dựa trên yêu cầu đặc thù và luồng nghiệp vụ riêng' : '100% hand-coded based on specific requirements and custom logic'}</td>
                    <td className="px-6 py-5 font-semibold text-[#1d1d1f] text-right whitespace-nowrap">{lang === 'vi' ? '30.000.000đ – 50.000.000đ' : '$1,250 – $2,083'}</td>
                  </tr>

                </tbody>
                <tbody className={`divide-y divide-[#d2d2d7]/30 text-[15px] ${activeServicePage === 'app' ? 'animate-in fade-in slide-in-from-right-2 duration-300' : 'hidden'}`}>
                  {/* App Services */}
                  <tr className="bg-[#f5f5f7]/20 hover:bg-[#f5f5f7]/50 transition-colors border-t-2 border-[#d2d2d7]/50">
                    <td className="px-6 py-5 font-semibold text-[#1d1d1f]">{lang === 'vi' ? 'Mobile App: Bán Hàng/Booking' : 'Mobile App: Shop/Booking'}</td>
                    <td className="px-6 py-5 text-[#5f636e] leading-relaxed">{lang === 'vi' ? 'App đa nền tảng (Flutter/RN), có Login, giỏ hàng/đặt lịch, Admin Panel' : 'Cross-platform app, Login, cart/booking, Admin Panel'}</td>
                    <td className="px-6 py-5 font-semibold text-[#1d1d1f] text-right whitespace-nowrap">{lang === 'vi' ? '20.000.000đ – 35.000.000đ' : '$833 – $1,458'}</td>
                  </tr>
                  <tr className="bg-[#f5f5f7]/20 hover:bg-[#f5f5f7]/50 transition-colors">
                    <td className="px-6 py-5 font-semibold text-[#1d1d1f]">{lang === 'vi' ? 'Mobile App: MXH/Ví Điện Tử' : 'Mobile App: Social/Wallet'}</td>
                    <td className="px-6 py-5 text-[#5f636e] leading-relaxed">{lang === 'vi' ? 'Real-time chat, nạp/rút tiền, bảo mật đa lớp, xử lý dữ liệu lớn' : 'Real-time chat, deposit/withdraw, multi-layer security, big data'}</td>
                    <td className="px-6 py-5 font-semibold text-[#1d1d1f] text-right whitespace-nowrap">{lang === 'vi' ? '40.000.000đ – 60.000.000đ' : '$1,666 – $2,500'}</td>
                  </tr>
                  <tr className="bg-[#f5f5f7]/20 hover:bg-[#f5f5f7]/50 transition-colors">
                    <td className="px-6 py-5 font-semibold text-[#1d1d1f]">{lang === 'vi' ? 'Mobile App: Quản Trị Nội Bộ' : 'Mobile App: Internal Mgmt'}</td>
                    <td className="px-6 py-5 text-[#5f636e] leading-relaxed">{lang === 'vi' ? 'Quản lý kho bãi, nhân sự, dự án, kết nối thiết bị chuyên dụng, chấm công' : 'Inventory, HR, project mgmt, custom device integration, attendance'}</td>
                    <td className="px-6 py-5 font-semibold text-[#1d1d1f] text-right whitespace-nowrap">{lang === 'vi' ? '30.000.000đ – 50.000.000đ' : '$1,250 – $2,083'}</td>
                  </tr>

                </tbody>
                <tbody className={`divide-y divide-[#d2d2d7]/30 text-[15px] ${activeServicePage === 'crm-ai' ? 'animate-in fade-in slide-in-from-right-2 duration-300' : 'hidden'}`}>
                  {/* CRM Services */}
                  <tr className="bg-[#f5f5f7]/20 hover:bg-[#f5f5f7]/50 transition-colors border-t-2 border-[#d2d2d7]/50">
                    <td className="px-6 py-5 font-semibold text-[#1d1d1f]">{lang === 'vi' ? 'CRM Quản Lý Bán Hàng' : 'Sales CRM'}</td>
                    <td className="px-6 py-5 text-[#5f636e] leading-relaxed">{lang === 'vi' ? 'Quản lý tệp khách hàng (Lead), lịch sử chăm sóc, hợp đồng, báo cáo doanh thu' : 'Lead mgmt, interaction history, contracts, revenue reports'}</td>
                    <td className="px-6 py-5 font-semibold text-[#1d1d1f] text-right whitespace-nowrap">{lang === 'vi' ? '15.000.000đ – 25.000.000đ' : '$625 – $1,041'}</td>
                  </tr>
                  <tr className="bg-[#f5f5f7]/20 hover:bg-[#f5f5f7]/50 transition-colors">
                    <td className="px-6 py-5 font-semibold text-[#1d1d1f]">{lang === 'vi' ? 'ERP Mini Đa Nền Tảng' : 'Multi-platform Mini ERP'}</td>
                    <td className="px-6 py-5 text-[#5f636e] leading-relaxed">{lang === 'vi' ? 'Website Admin + Mobile App cho nhân viên: Quản trị xuyên suốt Sales, HR, Kế toán, Kho' : 'Admin Web + Employee App: Integrated Sales, HR, Accounting, Inventory'}</td>
                    <td className="px-6 py-5 font-semibold text-[#1d1d1f] text-right whitespace-nowrap">{lang === 'vi' ? '35.000.000đ – 70.000.000đ' : '$1,458 – $2,916'}</td>
                  </tr>

                </tbody>
                <tbody className={`divide-y divide-[#d2d2d7]/30 text-[15px] ${activeServicePage === 'crm-ai' ? 'animate-in fade-in slide-in-from-right-2 duration-300' : 'hidden'}`}>
                  {/* AI Services */}
                  <tr className="bg-[#f5f5f7]/20 hover:bg-[#f5f5f7]/50 transition-colors border-t-2 border-[#d2d2d7]/50">
                    <td className="px-6 py-5 font-semibold text-[#1d1d1f]">{lang === 'vi' ? 'Tư vấn & Triển khai AI cho Doanh nghiệp' : 'Enterprise AI Consulting & Implementation'}</td>
                    <td className="px-6 py-5 text-[#5f636e] leading-relaxed">{lang === 'vi' ? 'Khảo sát nghiệp vụ, xác định bài toán AI ưu tiên, thiết kế lộ trình triển khai, tích hợp chatbot/trợ lý AI và tự động hóa quy trình vào hệ thống hiện có.' : 'Assess operations, prioritize AI use cases, design an implementation roadmap, and integrate AI assistants, chatbots, and workflow automation with existing systems.'}</td>
                    <td className="px-6 py-5 font-semibold text-[#1d1d1f] text-right whitespace-nowrap">{lang === 'vi' ? '20.000.000đ – 35.000.000đ' : '$833 – $1,458'}</td>
                  </tr>

                </tbody>
                <tbody className={`divide-y divide-[#d2d2d7]/30 text-[15px] ${activeServicePage === 'film' ? 'animate-in fade-in slide-in-from-right-2 duration-300' : 'hidden'}`}>
                  {/* AI Film Production */}
                  {[
                    { vi: 'Kịch bản & Phân cảnh AI', en: 'AI Script & Storyboard', detailVi: 'Logline, kịch bản (1 tập hoặc TVC), shot list, storyboard từng cảnh và bảng tạo hình nhân vật chính.', detailEn: 'Logline, script (single episode or ad), shot list, scene-by-scene storyboard and main character sheets.', priceVi: '2.500.000đ – 5.000.000đ', priceEn: '$104 – $208' },
                    { vi: 'TVC / Video quảng cáo AI (15–60 giây)', en: 'AI Ad Spot (15–60 seconds)', detailVi: 'Video quảng cáo sản phẩm/thương hiệu: kịch bản, hình ảnh sản phẩm và nhân vật, dựng, nhạc nền, chữ và logo; bàn giao cả bản 9:16 hoặc 16:9.', detailEn: 'Product/brand ad: script, product and character visuals, edit, music, titles and logo; delivered in 9:16 or 16:9.', priceVi: '4.500.000đ – 9.000.000đ', priceEn: '$188 – $375' },
                    { vi: 'Phim ngắn AI kể chuyện (1 tập, 2–3 phút)', en: 'AI Short Film (1 episode, 2–3 min)', detailVi: 'Trọn gói từ kịch bản đến bản dựng: nhân vật nhất quán qua mọi cảnh, chuyển động camera, lồng tiếng tiếng Việt, nhạc nền và phụ đề.', detailEn: 'Script to final cut: characters consistent across shots, camera movement, Vietnamese voice-over, music and subtitles.', priceVi: '7.500.000đ – 15.000.000đ', priceEn: '$313 – $625' },
                    { vi: 'MV / Video âm nhạc AI (3–4 phút)', en: 'AI Music Video (3–4 min)', detailVi: 'Phân cảnh theo lời và nhịp bài hát, dựng khớp beat, hiệu ứng chuyển cảnh và chỉnh màu điện ảnh.', detailEn: 'Storyboard following lyrics and tempo, beat-matched edit, transitions and cinematic grading.', priceVi: '9.000.000đ – 18.000.000đ', priceEn: '$375 – $750' },
                    { vi: 'Short Drama AI – Trọn gói 10 tập', en: 'AI Short Drama – 10-Episode Package', detailVi: '10 tập 1–2 phút khung dọc 9:16 cho TikTok/Reels/app phim ngắn: kịch bản phân tập có móc câu cuối tập, dàn nhân vật, lồng tiếng, poster và thumbnail.', detailEn: '10 vertical 9:16 episodes of 1–2 min for TikTok/Reels/short-drama apps: cliffhanger episode scripts, cast design, voice-over, poster and thumbnails.', priceVi: '45.000.000đ – 80.000.000đ', priceEn: '$1,875 – $3,333' },
                    { vi: 'Lồng tiếng / Thuyết minh tiếng Việt', en: 'Vietnamese Voice-over / Narration', detailVi: 'Giọng đọc AI tiếng Việt tự nhiên, phân vai nhiều nhân vật, khớp khẩu hình cơ bản (tính theo mỗi 5 phút thành phẩm).', detailEn: 'Natural Vietnamese AI voices, multiple roles, basic lip-sync (per 5 minutes of finished video).', priceVi: '800.000đ – 1.500.000đ', priceEn: '$33 – $63' },
                    { vi: 'Poster phim / Key visual', en: 'Film Poster / Key Visual', detailVi: 'Thiết kế poster dọc và bản ngang làm thumbnail, đồng bộ nhận diện với phim.', detailEn: 'Vertical poster plus a landscape thumbnail, matched to the film identity.', priceVi: '800.000đ – 2.000.000đ/mẫu', priceEn: '$33 – $83/design' },
                  ].map(service => (
                    <tr key={service.vi} className="bg-[#f5f5f7]/20 hover:bg-[#f5f5f7]/50 transition-colors first:border-t-2 first:border-[#d2d2d7]/50">
                      <td className="px-6 py-5 font-semibold text-[#1d1d1f]">{lang === 'vi' ? service.vi : service.en}</td>
                      <td className="px-6 py-5 text-[#5f636e] leading-relaxed">{lang === 'vi' ? service.detailVi : service.detailEn}</td>
                      <td className="px-6 py-5 font-semibold text-[#1d1d1f] text-right whitespace-nowrap">{lang === 'vi' ? service.priceVi : service.priceEn}</td>
                    </tr>
                  ))}
                  <tr className="bg-[#fdf2f8]">
                    <td colSpan={3} className="px-6 py-4 text-[13px] text-[#831843] leading-relaxed">{lang === 'vi' ? 'Lưu ý: Mỗi gói gồm 2 vòng chỉnh sửa và bàn giao MP4 1080p. Giá chưa gồm bản quyền nhạc thương mại, diễn viên/giọng đọc người thật và credit model AI cao cấp theo yêu cầu riêng. Thời gian: TVC 3–5 ngày, phim 1 tập 5–7 ngày, series 10 tập 2–4 tuần.' : 'Note: Every package includes 2 revision rounds and 1080p MP4 delivery. Prices exclude commercial music licensing, real actors/voice talent and premium AI model credits requested separately. Timeline: ad spot 3–5 days, single episode 5–7 days, 10-episode series 2–4 weeks.'}</td>
                  </tr>
                </tbody>
                <tbody className={`divide-y divide-[#d2d2d7]/30 text-[15px] ${activeServicePage === 'dev' ? 'animate-in fade-in slide-in-from-right-2 duration-300' : 'hidden'}`}>
                  {/* Developer Account Registration */}
                  {[
                    { vi: 'Đăng ký Android – tài khoản cá nhân', en: 'Android Registration – Individual Account', detailVi: 'Hỗ trợ đăng ký và cấu hình tài khoản Google Play Console cá nhân.', detailEn: 'Registration and configuration support for an individual Google Play Console account.', priceVi: '1.500.000đ – 2.700.000đ', priceEn: '$62 – $112' },
                    { vi: 'Đăng ký Android – tài khoản doanh nghiệp', en: 'Android Registration – Organization Account', detailVi: 'Hỗ trợ đăng ký tài khoản Google Play Console cho doanh nghiệp/tổ chức.', detailEn: 'Registration support for a business or organization Google Play Console account.', priceVi: '2.500.000đ – 4.500.000đ', priceEn: '$104 – $188' },
                    { vi: 'Đăng ký iOS – tài khoản cá nhân', en: 'iOS Registration – Individual Account', detailVi: 'Hỗ trợ đăng ký tài khoản Apple Developer cá nhân.', detailEn: 'Registration support for an individual Apple Developer account.', priceVi: '2.500.000đ – 4.500.000đ', priceEn: '$104 – $188' },
                    { vi: 'Đăng ký iOS – tài khoản doanh nghiệp', en: 'iOS Registration – Organization Account', detailVi: 'Hỗ trợ chuẩn bị và đăng ký tài khoản Apple Developer doanh nghiệp.', detailEn: 'Preparation and registration support for an organization Apple Developer account.', priceVi: '3.500.000đ – 6.300.000đ', priceEn: '$146 – $263' },
                    { vi: 'Đăng ký Android + iOS – tài khoản cá nhân', en: 'Android + iOS Registration – Individual Accounts', detailVi: 'Đăng ký đồng thời tài khoản Google Play Console và Apple Developer cá nhân.', detailEn: 'Combined registration for individual Google Play Console and Apple Developer accounts.', priceVi: '4.000.000đ – 7.200.000đ', priceEn: '$167 – $300' },
                    { vi: 'Đăng ký Android + iOS – tài khoản doanh nghiệp', en: 'Android + iOS Registration – Organization Accounts', detailVi: 'Đăng ký đồng thời tài khoản Google Play Console và Apple Developer cho doanh nghiệp.', detailEn: 'Combined registration for organization Google Play Console and Apple Developer accounts.', priceVi: '5.500.000đ – 9.900.000đ', priceEn: '$229 – $413' },
                    { vi: 'Hỗ trợ mã D-U-N-S', en: 'D-U-N-S Number Support', detailVi: 'Hỗ trợ chuẩn bị thông tin và làm hồ sơ xin mã D-U-N-S cho doanh nghiệp.', detailEn: 'Support for preparing information and applying for a business D-U-N-S number.', priceVi: '1.500.000đ – 2.700.000đ', priceEn: '$62 – $112' },
                    { vi: 'Website doanh nghiệp phục vụ đăng ký tài khoản Dev', en: 'Business Website for Developer Account Registration', detailVi: 'Xây dựng website doanh nghiệp cơ bản phục vụ riêng cho hồ sơ đăng ký tài khoản Dev doanh nghiệp.', detailEn: 'Basic business website development specifically for an organization developer-account registration profile.', priceVi: '3.000.000đ – 5.400.000đ', priceEn: '$125 – $225' },
                    { vi: 'Email doanh nghiệp', en: 'Business Email', detailVi: 'Thiết lập email theo tên miền doanh nghiệp phục vụ xác minh hồ sơ.', detailEn: 'Business-domain email setup for profile verification.', priceVi: '500.000đ – 900.000đ', priceEn: '$21 – $38' },
                  ].map(service => (
                    <tr key={service.vi} className="bg-[#f5f5f7]/20 hover:bg-[#f5f5f7]/50 transition-colors first:border-t-2 first:border-[#d2d2d7]/50">
                      <td className="px-6 py-5 font-semibold text-[#1d1d1f]">{lang === 'vi' ? service.vi : service.en}</td>
                      <td className="px-6 py-5 text-[#5f636e] leading-relaxed">{lang === 'vi' ? service.detailVi : service.detailEn}</td>
                      <td className="px-6 py-5 font-semibold text-[#1d1d1f] text-right whitespace-nowrap">{lang === 'vi' ? service.priceVi : service.priceEn}</td>
                    </tr>
                  ))}

                </tbody>
                <tbody className={`divide-y divide-[#d2d2d7]/30 text-[15px] ${activeServicePage === 'ads' ? 'animate-in fade-in slide-in-from-right-2 duration-300' : 'hidden'}`}>
                  {/* App Growth & Ads */}
                  {[
                    { vi: 'App Growth & Ads – Starter', en: 'App Growth & Ads – Starter', detailVi: 'Meta Ads hoặc TikTok Ads; thiết lập tài khoản và campaign App Install; nghiên cứu khách hàng, A/B test, tối ưu CPC/CTR/CPI; theo dõi hàng tuần, báo cáo tháng; tối đa 3 campaign. Ngân sách ads đề xuất từ 5.000.000đ/tháng.', detailEn: 'Meta Ads or TikTok Ads; App Install campaign setup, audience research, A/B testing, CPC/CTR/CPI optimization, weekly optimization, monthly reporting, and up to 3 active campaigns. Suggested ad spend from $208/month.', priceVi: '2.490.000đ/tháng', priceEn: '$104/month' },
                    { vi: 'App Growth & Ads – Growth', en: 'App Growth & Ads – Growth', detailVi: 'Meta Ads + TikTok Ads; App Install, Conversion/Registration, Retargeting, Custom/Lookalike Audience; 6 creative/video ads mỗi tháng; tối ưu CPI/CPA và báo cáo tăng trưởng tháng. Ngân sách ads đề xuất 10.000.000đ – 30.000.000đ/tháng.', detailEn: 'Meta Ads + TikTok Ads; App Install, Conversion/Registration, retargeting, Custom/Lookalike Audiences, 6 creatives/videos per month, CPI/CPA optimization, and monthly growth reporting. Suggested ad spend $417–$1,250/month.', priceVi: '4.490.000đ/tháng', priceEn: '$187/month' },
                    { vi: 'App Growth & Ads – Scale', en: 'App Growth & Ads – Scale', detailVi: 'Chiến lược User Acquisition; campaign Install/Register/Active User; retargeting nâng cao; 10–15 creative/video ads mỗi tháng; theo dõi CPI/CPA/ROAS, phân tích funnel, scale campaign hiệu quả và tư vấn chiến lược. Ngân sách ads đề xuất từ 30.000.000đ/tháng.', detailEn: 'User Acquisition strategy; Install/Register/Active User campaigns, advanced retargeting, 10–15 creatives/videos per month, CPI/CPA/ROAS tracking, funnel analysis, campaign scaling, and strategy consulting. Suggested ad spend from $1,250/month.', priceVi: '7.900.000đ/tháng', priceEn: '$329/month' },
                    { vi: 'App Growth & Ads – Setup Only', en: 'App Growth & Ads – Setup Only', detailVi: 'Setup Meta Ads, TikTok Ads, kết nối ứng dụng, campaign ban đầu, audience và tracking cơ bản; bàn giao cấu hình để khách tự vận hành.', detailEn: 'Meta Ads and TikTok Ads setup, app connection, initial campaign, basic audiences and tracking, plus configuration handover for self-management.', priceVi: '1.490.000đ/lần', priceEn: '$62/one-time' },
                    { vi: 'App Growth & Ads – Growth 3 Tháng', en: 'App Growth & Ads – Growth 3 Months', detailVi: 'Gói Growth trong 3 tháng; tiết kiệm 1.570.000đ so với thanh toán hàng tháng.', detailEn: 'Three-month Growth package; saves $65 compared with monthly payment.', priceVi: '11.900.000đ', priceEn: '$496' },
                    { vi: 'App Growth & Ads – Scale 3 Tháng', en: 'App Growth & Ads – Scale 3 Months', detailVi: 'Gói Scale trong 3 tháng; tiết kiệm 1.800.000đ so với thanh toán hàng tháng.', detailEn: 'Three-month Scale package; saves $75 compared with monthly payment.', priceVi: '21.900.000đ', priceEn: '$913' },
                  ].map(service => (
                    <tr key={service.vi} className="bg-[#f5f5f7]/20 hover:bg-[#f5f5f7]/50 transition-colors">
                      <td className="px-6 py-5 font-semibold text-[#1d1d1f]">{service.vi}</td>
                      <td className="px-6 py-5 text-[#5f636e] leading-relaxed">{lang === 'vi' ? service.detailVi : service.detailEn}</td>
                      <td className="px-6 py-5 font-semibold text-[#1d1d1f] text-right whitespace-nowrap">{lang === 'vi' ? service.priceVi : service.priceEn}</td>
                    </tr>
                  ))}
                  <tr className="bg-[#fff8e6]">
                    <td colSpan={3} className="px-6 py-4 text-[13px] text-[#6b5a2c] leading-relaxed">{lang === 'vi' ? 'Lưu ý: Ngân sách quảng cáo được khách hàng thanh toán riêng cho Meta/TikTok và không nằm trong phí dịch vụ StorePublish. StorePublish không cam kết số lượt cài đặt cố định; hiệu quả phụ thuộc vào sản phẩm, nội dung, thị trường, ngân sách và dữ liệu thực tế.' : 'Note: Advertising spend is paid separately by the client to Meta/TikTok and is not included in the StorePublish service fee. StorePublish does not guarantee a fixed number of installs; results depend on the product, creative, market, budget, and real-world data.'}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>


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

          <div data-reveal-item style={{ animationDelay: '300ms' }} className="tilt-card mt-8 bg-[#1d1d1f] rounded-[24px] p-8 text-white grid grid-cols-1 lg:grid-cols-2 gap-7 shadow-[0_4px_24px_rgba(0,0,0,0.08)] overflow-hidden">
            <div className="flex flex-col justify-center md:px-2">
              <p className="text-[13px] font-medium text-[#8abfe3] mb-2">{lang === 'vi' ? 'Dự án của StorePublish' : 'A StorePublish project'}</p>
              <h3 className="text-3xl font-semibold tracking-tight mb-3">AutoFarm</h3>
              <p className="text-[14px] text-white/75 leading-relaxed max-w-xl mb-6">
                {lang === 'vi'
                  ? 'Nền tảng tự động hoá social media cho nuôi nick, tương tác Threads, xử lý Facebook Reels và báo cáo trực tiếp qua Telegram.'
                  : 'A social-media automation platform for account nurturing, Threads engagement, Facebook Reels workflows, and direct Telegram reporting.'}
              </p>
              <a href="https://www.autofarm.space/" target="_blank" rel="noopener noreferrer" className="w-fit inline-flex items-center justify-center px-5 py-3 rounded-full bg-white text-[#022640] text-[14px] font-semibold transition-transform duration-300 hover:scale-105">
                {lang === 'vi' ? 'Mở AutoFarm' : 'Open AutoFarm'}
              </a>
            </div>

            <div className="relative rounded-[18px] overflow-hidden bg-[#07131f] border border-white/15 shadow-2xl aspect-[16/10] group">
              <iframe
                src="https://www.autofarm.space/"
                title="AutoFarm live preview"
                loading="lazy"
                referrerPolicy="strict-origin-when-cross-origin"
                className="absolute inset-0 h-full w-full border-0 bg-white"
              />
              <a href="https://www.autofarm.space/" target="_blank" rel="noopener noreferrer" aria-label={lang === 'vi' ? 'Mở AutoFarm ở trang mới' : 'Open AutoFarm in a new tab'} title={lang === 'vi' ? 'Mở AutoFarm' : 'Open AutoFarm'} className="absolute right-3 top-3 grid h-10 w-10 place-items-center rounded-full bg-[#16171a] text-white opacity-0 translate-y-1 transition-all duration-300 group-hover:opacity-100 group-hover:translate-y-0 focus-visible:opacity-100">
                <SquareArrowOutUpRight className="w-5 h-5" aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer id="contact" className="py-16 bg-white text-[#1d1d1f] border-t border-[#d2d2d7]/50">
        <div className="max-w-6xl mx-auto px-4 md:px-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-12 mb-12">
            <div>
              <h2 className="text-4xl font-semibold tracking-tight mb-4 text-[#16171a]">StorePublish</h2>
              <p className="text-[#5f636e] max-w-sm text-[15px]">{lang === 'vi' ? 'Giải pháp trọn gói đưa ứng dụng lên App Store và Google Play.' : 'End-to-end solution for publishing apps to the App Store and Google Play.'}</p>
            </div>
            <div className="grid grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] gap-5 sm:gap-8">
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
