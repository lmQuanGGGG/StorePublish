"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import "./lower.css";

/** Bề ngang từng chữ số của Mona Sans nét 600 (em), để số đang lăn vẫn sít như chữ thường. */
const WIDTH = [0.637, 0.401, 0.585, 0.598, 0.658, 0.605, 0.636, 0.604, 0.624, 0.636];
const DIGITS = Array.from({ length: 10 }, (_, digit) => digit);

/** Số tiền lăn từng chữ số: lăn từ 0 lên khi vừa cuộn tới, sau đó số đổi chữ nào thì chữ đó lăn. */
export default function RollingNumber({ text }: { text: string }) {
  const rootRef = useRef<HTMLSpanElement>(null);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      setSeen(true);
      observer.disconnect();
    }, { rootMargin: "0px 0px -10% 0px" });
    observer.observe(root);
    return () => observer.disconnect();
  }, []);

  const chars = Array.from(text);
  return (
    <span className="roll" ref={rootRef}>
      <span className="roll-read">{text}</span>
      <span className="roll-face" aria-hidden="true">
        {chars.map((char, index) => {
          const place = chars.length - index; // đếm từ phải sang để hàng đơn vị luôn là hàng đơn vị
          if (char < "0" || char > "9") return <span key={place}>{char}</span>;
          const digit = seen ? Number(char) : 0;
          return (
            <span className="roll-digit" key={place} style={{ "--d": digit, "--w": `${WIDTH[digit]}em`, "--k": place } as CSSProperties}>
              <span>{DIGITS.map((value) => <b key={value} data-now={(seen && value === digit) || undefined}>{value}</b>)}</span>
            </span>
          );
        })}
      </span>
    </span>
  );
}
