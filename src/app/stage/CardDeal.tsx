"use client";

import { useEffect } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

// Chia bài cho các lưới [data-deal]: thẻ nằm úp thành xấp ở giữa, cuộn tới đâu thì từng lá bay về chỗ và lật mặt tới đó.
// Không ghim trang. GSAP chỉ dùng `transform`, còn nghiêng theo chuột (PointerDepth) dùng thuộc tính `rotate` nên không giẫm nhau.
export default function CardDeal() {
  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const media = gsap.matchMedia();
    const grids = gsap.utils.toArray<HTMLElement>("[data-deal]");

    media.add("(min-width: 768px) and (prefers-reduced-motion: no-preference)", () => {
      grids.forEach((grid) => {
        const cards = Array.from(grid.children) as HTMLElement[];
        const middle = (cards.length - 1) / 2;
        const timeline = gsap.timeline({
          defaults: { ease: "power2.out" },
          scrollTrigger: { trigger: grid, start: "top 96%", end: "top 46%", scrub: 0.5, invalidateOnRefresh: true },
        });
        cards.forEach((card, index) => {
          const at = index * 0.16;
          timeline
            .fromTo(
              card,
              {
                // offset* không tính transform nên đo được chỗ thật dù thẻ đang bay.
                x: () => grid.clientWidth / 2 - (card.offsetLeft + card.offsetWidth / 2),
                y: () => grid.clientHeight / 2 - (card.offsetTop + card.offsetHeight / 2) + 70 - index * 3,
                z: -index * 2,
                rotationZ: (index - middle) * 5,
                scale: 0.8,
              },
              { x: 0, y: 0, z: 0, rotationZ: 0, scale: 1, duration: 0.5 },
              at,
            )
            .fromTo(card, { rotationY: 180 }, { rotationY: 0, duration: 0.42, ease: "power1.inOut" }, at + 0.06);
        });
      });
    });

    // Điện thoại: thẻ xếp một cột, mỗi thẻ tự dựng lên khi tới lượt.
    media.add("(max-width: 767px) and (prefers-reduced-motion: no-preference)", () => {
      grids.forEach((grid) => {
        Array.from(grid.children).forEach((card, index) => {
          gsap.fromTo(
            card,
            { rotationX: -38, rotationZ: index % 2 ? 4 : -4, y: 70, scale: 0.9 },
            { rotationX: 0, rotationZ: 0, y: 0, scale: 1, ease: "power2.out", scrollTrigger: { trigger: card, start: "top 100%", end: "top 66%", scrub: 0.4 } },
          );
        });
      });
    });
    return () => media.revert();
  }, []);

  return null;
}
