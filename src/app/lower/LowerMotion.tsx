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
// - [data-calc]: kệ khối nhô lên từng ô, từng thẻ nghiêng vào chỗ, tờ báo giá chạy ra từ khe máy.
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
      for (const [index, tile] of all("[data-calc='pick'] .tiles button").entries()) {
        rise(tile, { from: { y: 70 + (index % 4) * 34, rotationX: -34, opacity: 0, transformOrigin: "50% 100%" }, span: ["top 104%", "top 80%"], trigger: tile.parentElement ?? tile });
      }
      for (const card of all("[data-calc='pick'] > .calc-card")) rise(card, { from: { y: 90, rotationX: -18, opacity: 0, transformOrigin: "50% 0%" }, span: ["top 100%", "top 74%"] });
      for (const paper of all("[data-calc='sum'] .paper")) rise(paper, { from: { yPercent: -101 }, to: { yPercent: 0, ease: "none" }, span: ["top 100%", "top 72%"], trigger: paper.parentElement ?? paper });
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
