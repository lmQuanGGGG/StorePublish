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

// Hiệu ứng cuộn cho khu chi phí; chỉ đổi cách hiện ra, không đụng nội dung. Khu tính phí có cảnh riêng ở quote/CalcStage.tsx.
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
      for (const line of all("[data-read] > p")) rise(line, { from: { opacity: 0.16 }, span: ["top 84%", "top 60%"] });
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
    // Cột báo giá cao hơn màn hình thì để nó trôi lên tới khi thấy hết phần gửi rồi mới dính.
    let timer = 0;
    const columns = all("[data-calc='sum']");
    const sized = new ResizeObserver(() => {
      for (const column of columns) column.style.top = `${Math.min(60, window.innerHeight - column.offsetHeight - 16)}px`;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => ScrollTrigger.refresh(true), 160);
    });
    for (const target of [document.body, ...columns]) sized.observe(target);
    return () => {
      window.clearTimeout(timer);
      sized.disconnect();
      media.revert();
    };
  }, []);

  return null;
}
