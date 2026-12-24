"use client";

import { useEffect } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

type Rise = {
  from: gsap.TweenVars;
  to?: gsap.TweenVars;
  /** Bắt đầu và kết thúc, theo cách ghi của ScrollTrigger. */
  span: [start: string, end: string];
  trigger?: Element;
};

// Hiệu ứng cuộn cho khu tính phí và chi phí; chỉ đổi cách hiện ra, không đụng nội dung hay cách tính.
// - [data-calc]: hai cột của bảng tính ráp lại từ hai phía, từng lựa chọn trượt vào chỗ.
// - [data-book]: thẻ chi phí và thẻ ghi chú mở ra như hai trang sách; [data-read] thì đoạn nào tới tầm mắt đoạn đó đậm lên.
export default function LowerMotion() {
  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const all = (selector: string) => gsap.utils.toArray<HTMLElement>(selector);
    const rise = (target: HTMLElement, { from, to, span: [start, end], trigger = target }: Rise) => {
      gsap.fromTo(
        target,
        { transformPerspective: 1500, ...from },
        { x: 0, y: 0, rotationX: 0, rotationY: 0, opacity: 1, ease: "power2.out", ...to, scrollTrigger: { trigger, start, end, scrub: 0.45, invalidateOnRefresh: true } },
      );
    };
    const media = gsap.matchMedia();

    media.add("(prefers-reduced-motion: no-preference)", () => {
      for (const row of all("[data-calc='pick'] label")) rise(row, { from: { x: -54, rotationY: 24, opacity: 0, transformOrigin: "0% 50%" }, span: ["top 99%", "top 78%"] });
      for (const line of all("[data-read] > p")) rise(line, { from: { opacity: 0.16 }, span: ["top 84%", "top 60%"] });
    });

    media.add("(min-width: 1024px) and (prefers-reduced-motion: no-preference)", () => {
      for (const card of all("[data-calc='pick'] > *")) rise(card, { from: { y: 120, rotationX: -20, rotationY: 9, opacity: 0, transformOrigin: "50% 0%" }, span: ["top 100%", "top 66%"] });
      for (const column of all("[data-calc='sum']")) {
        (Array.from(column.children) as HTMLElement[]).forEach((card, index) => rise(card, { from: { y: 90 + index * 70, rotationY: -32, opacity: 0, transformOrigin: "100% 50%" }, span: ["top 100%", "top 52%"], trigger: column }));
      }
    });
    media.add("(max-width: 1023px) and (prefers-reduced-motion: no-preference)", () => {
      for (const card of all("[data-calc] > *")) rise(card, { from: { y: 80, rotationX: -24, opacity: 0, transformOrigin: "50% 0%" }, span: ["top 100%", "top 74%"] });
    });

    media.add("(min-width: 768px) and (prefers-reduced-motion: no-preference)", () => {
      for (const book of all("[data-book]")) {
        const [left, right] = Array.from(book.children) as HTMLElement[];
        rise(left, { from: { rotationY: 66, y: 110, transformOrigin: "calc(100% + 16px) 30%", "--shade": 1 }, to: { "--shade": 0 }, span: ["top 88%", "top 30%"], trigger: book });
        rise(right, { from: { rotationY: -66, y: 110, transformOrigin: "-16px 30%", "--shade": 1 }, to: { "--shade": 0 }, span: ["top 88%", "top 30%"], trigger: book });
      }
    });
    media.add("(max-width: 767px) and (prefers-reduced-motion: no-preference)", () => {
      for (const page of all("[data-book] > *")) rise(page, { from: { rotationX: -46, y: 40, transformOrigin: "50% 0%" }, span: ["top 100%", "top 58%"] });
    });

    // Đổi nhóm trong bảng tính hay đổi ngôn ngữ làm trang dài ngắn khác đi: chờ yên rồi đo lại các mốc cuộn.
    let timer = 0;
    const sized = new ResizeObserver(() => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => ScrollTrigger.refresh(true), 160);
    });
    sized.observe(document.body);
    return () => {
      window.clearTimeout(timer);
      sized.disconnect();
      media.revert();
    };
  }, []);

  return null;
}
