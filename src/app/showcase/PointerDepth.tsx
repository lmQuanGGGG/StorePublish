"use client";

import { useEffect } from "react";

// Hiệu ứng chiều sâu theo con trỏ cho màn có chuột:
// - Hero: ghi --hero-px / --hero-py (-0.5..0.5, đã làm mượt) để CSS dịch các lớp nền/chữ/vệt sáng.
// - [data-tilt]: nghiêng 3D về phía con trỏ, kèm vệt sáng (--glare-x / --glare-y).
// Chỉ dùng thuộc tính CSS riêng `rotate` / `translate`, không đụng `transform`
// mà GSAP và framer-motion đang điều khiển, nên không giẫm chân nhau.

const FINE_POINTER = "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)";
const DEFAULT_TILT_DEG = 9;

function resetTilt(element: HTMLElement) {
  element.style.rotate = "";
  element.style.removeProperty("--tilt-active");
}

export default function PointerDepth() {
  useEffect(() => {
    if (!window.matchMedia(FINE_POINTER).matches) return;

    const hero = document.querySelector<HTMLElement>("[data-scroll-hero]");
    const target = { x: 0, y: 0 };
    const current = { x: 0, y: 0 };
    let heroFrame = 0;
    let activeTilt: HTMLElement | null = null;

    const stepHero = () => {
      current.x += (target.x - current.x) * 0.08;
      current.y += (target.y - current.y) * 0.08;
      hero?.style.setProperty("--hero-px", current.x.toFixed(4));
      hero?.style.setProperty("--hero-py", current.y.toFixed(4));
      const settled = Math.abs(target.x - current.x) < 0.0005 && Math.abs(target.y - current.y) < 0.0005;
      heroFrame = settled ? 0 : window.requestAnimationFrame(stepHero);
    };
    const kickHero = () => { if (!heroFrame) heroFrame = window.requestAnimationFrame(stepHero); };

    const onPointerMove = (event: PointerEvent) => {
      if (hero) {
        const bounds = hero.getBoundingClientRect();
        const inside = event.clientY >= bounds.top && event.clientY <= bounds.bottom;
        target.x = inside ? event.clientX / window.innerWidth - 0.5 : 0;
        target.y = inside ? (event.clientY - bounds.top) / bounds.height - 0.5 : 0;
        kickHero();
      }

      const tilt = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-tilt]") : null;
      if (activeTilt && activeTilt !== tilt) resetTilt(activeTilt);
      activeTilt = tilt;
      if (!tilt) return;

      const bounds = tilt.getBoundingClientRect();
      const px = Math.min(Math.max((event.clientX - bounds.left) / bounds.width, 0), 1);
      const py = Math.min(Math.max((event.clientY - bounds.top) / bounds.height, 0), 1);
      const maxDeg = Number(tilt.dataset.tilt) || DEFAULT_TILT_DEG;
      // Nghiêng quanh trục X theo chiều dọc, quanh trục Y theo chiều ngang,
      // gộp thành một trục-góc vì thuộc tính `rotate` chỉ nhận một trục.
      const rotateX = (0.5 - py) * maxDeg;
      const rotateY = (px - 0.5) * maxDeg;
      const angle = Math.hypot(rotateX, rotateY);
      tilt.style.rotate = angle < 0.01 ? "" : `${(rotateX / angle).toFixed(4)} ${(rotateY / angle).toFixed(4)} 0 ${angle.toFixed(2)}deg`;
      tilt.style.setProperty("--glare-x", `${(px * 100).toFixed(1)}%`);
      tilt.style.setProperty("--glare-y", `${(py * 100).toFixed(1)}%`);
      tilt.style.setProperty("--tilt-active", "1");
    };

    const onPointerLeave = () => {
      target.x = 0;
      target.y = 0;
      kickHero();
      if (activeTilt) resetTilt(activeTilt);
      activeTilt = null;
    };

    document.addEventListener("pointermove", onPointerMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onPointerLeave);
    return () => {
      document.removeEventListener("pointermove", onPointerMove);
      document.documentElement.removeEventListener("pointerleave", onPointerLeave);
      if (heroFrame) window.cancelAnimationFrame(heroFrame);
      if (activeTilt) resetTilt(activeTilt);
    };
  }, []);

  return null;
}
