"use client";

import { useEffect } from "react";
import Lenis from "lenis";
import "lenis/dist/lenis.css";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

declare global {
  interface Window {
    portfolioLenis?: Lenis;
  }
}

// Cuộn mượt Lenis, cùng cấu hình với portfolio-quang (src/components/motion/SmoothScroll.tsx).
// Khác portfolio: anchors theo scroll-margin của từng khu (giống cuộn gốc của trang) và
// allowNestedScroll để bảng dịch vụ, ô báo giá, khung tổng kết vẫn cuộn bên trong như cũ.
export default function SmoothScroll() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    gsap.registerPlugin(ScrollTrigger);

    const lenis = new Lenis({
      duration: 1,
      smoothWheel: true,
      syncTouch: false,
      wheelMultiplier: 1,
      touchMultiplier: 1.1,
      anchors: true,
      allowNestedScroll: true,
    });

    const updateScrollTrigger = () => ScrollTrigger.update();
    const tick = (time: number) => lenis.raf(time * 1000);

    window.portfolioLenis = lenis;
    lenis.on("scroll", updateScrollTrigger);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    return () => {
      lenis.off("scroll", updateScrollTrigger);
      gsap.ticker.remove(tick);
      lenis.destroy();
      if (window.portfolioLenis === lenis) window.portfolioLenis = undefined;
    };
  }, []);

  return null;
}

/** Cuộn tới một khu theo id: dùng Lenis khi có, không thì cuộn mượt của trình duyệt. */
export function scrollToSection(id: string) {
  const target = document.getElementById(id);
  if (!target) return;
  if (window.portfolioLenis) window.portfolioLenis.scrollTo(target);
  else target.scrollIntoView({ behavior: "smooth" });
}
