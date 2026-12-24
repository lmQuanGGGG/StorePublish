"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { ArrowUp } from "lucide-react";
import { clamp01, seg, smooth, track } from "../stage/timeline";
import { createRibs, type Ribs } from "./ribs";
import { BAR, runScene } from "./scene";
import "./lower.css";

type FinaleProps = {
  lang: "vi" | "en";
  /** Câu mở đầu trang, nhắc lại ở cuối: dòng lớn và dòng nhỏ. */
  title: [string, string];
};

const ZALO = "0387 412 607";

/** Nhịp của cảnh theo tiến độ cuộn 0..1: chấm màu, viên thuốc có tên, khối màu nở ra, phủ kín phía trên màn hình. */
const BEATS = {
  name: [0.18, 0.31],
  nameOut: [0.4, 0.5],
  open: 0.64,
} as const;

/** Số chữ ở dòng dài hơn khi ngắt câu làm hai dòng cho cân nhất, để cỡ chữ trên điện thoại vừa đúng hai dòng. */
const halfLine = (words: string[]) => {
  if (words.length < 2) return words[0].length;
  const size = (part: string[]) => part.join(" ").length;
  return Math.min(...words.slice(1).map((_, cut) => Math.max(size(words.slice(0, cut + 1)), size(words.slice(cut + 1)))));
};

// Hình khối ở từng mốc. Số nhân với bề rộng (w) hoặc chiều cao (h) của khung nhìn, trừ chấm và vạch đầu tiên tính bằng px.
const shape = (w: number, h: number) => {
  const small = w < 700;
  const pillW = Math.min(w * (small ? 0.42 : 0.27), 360), pillH = Math.min(h * 0.078, small ? 46 : 66);
  const wide = Math.max(w * 1.15, h * 1.2), rib = w * (small ? 0.2 : 0.12);
  return {
    x: () => w / 2,
    y: track([[0, h * 0.5], [0.42, h * 0.5], [0.62, h * 0.46], [0.84, h * -0.2], [1, h * -0.2]]),
    halfW: track([[0, 7], [0.06, 7], [0.14, 44], [0.27, pillW], [0.39, pillW * 1.03], [0.6, w * (small ? 0.46 : 0.4)], [0.84, wide], [1, wide]]),
    halfH: track([[0, 7], [0.06, 7], [0.14, 6], [0.27, pillH], [0.39, pillH * 1.03], [0.6, h * 0.33], [0.84, h * 1.03], [1, h * 1.03]]),
    depth: track([[0, 12], [0.14, 12], [0.27, pillH * 1.1], [0.39, pillH * 1.1], [0.6, h * 0.31], [0.84, h * 0.74], [1, h * 0.74]]),
    crisp: track([[0, 1], [0.38, 1], [0.52, 0], [1, 0]]),
    cool: track([[0, 0.3], [0.14, 0.42], [0.27, 0.7], [0.39, 0.74], [0.56, 1], [1, 1]]),
    // Viên thuốc rộng đúng 5 sọc.
    rib: track([[0, pillW * 0.4], [0.27, pillW * 0.4], [0.39, pillW * 0.412], [0.52, pillW * 0.42], [0.84, rib], [1, rib]]),
    lens: track([[0, 1], [0.14, 1], [0.27, 1.55], [0.39, 1.7], [0.6, 2.1], [0.84, 1.3], [1, 1.3]]),
    bend: track([[0, 0], [0.14, 0], [0.27, 0.26], [0.6, 0.3], [0.84, 0.12], [1, 0.12]]),
    sway: track([[0, 0], [0.38, 1.5], [0.6, h * 0.05], [0.84, h * 0.022], [1, h * 0.022]]),
  };
};

// Cảnh khép trang: một chấm màu kéo thành viên thuốc mang tên StorePublish, nở ra sau lớp kính sọc rồi phủ kín màn hình
// với câu mở đầu trang và lối nhắn Zalo. Cuộn tới đâu cảnh chạy tới đó.
export default function Finale({ lang, title }: FinaleProps) {
  const rootRef = useRef<HTMLElement>(null);
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState(ZALO.length);

  useEffect(() => {
    const root = rootRef.current, view = root?.querySelector<HTMLElement>(".finale-view"), canvas = root?.querySelector("canvas"), name = root?.querySelector<HTMLElement>(".finale-name"), copy = root?.querySelector<HTMLElement>(".finale-copy");
    if (!root || !view || !canvas || !name || !copy) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let ribs: Ribs | null | undefined, w = 0, h = 0, form = shape(1, 1), opened = false, lastTop = NaN, lastDraw = 0;
    // Chạm đáy trang thì chân trang che mất phần dưới cảnh: chữ dời xuống và nhỏ lại cho gọn trong phần còn thấy.
    let footer = 1, rest = { y: 0, scale: 1 };

    const plain = () => {
      ribs = null;
      root.dataset.plain = "";
    };
    const fit = () => {
      if (view.clientWidth === w && view.clientHeight === h) return;
      w = view.clientWidth;
      h = view.clientHeight;
      lastTop = NaN;
      form = shape(w, h);
      ribs?.resize(w, h);
      footer = (root.nextElementSibling as HTMLElement | null)?.offsetHeight || 1;
      const parts = Array.from(copy.children) as HTMLElement[], top = parts[0].offsetTop, tall = parts[parts.length - 1].offsetTop + parts[parts.length - 1].offsetHeight - top;
      const room = h - footer, scale = Math.min(1, (room - 84) / tall);
      rest = room > 0 && scale > 0.62 ? { y: footer + room / 2 - (top + tall / 2) - 6, scale } : { y: 0, scale: 1 };
      copy.style.transformOrigin = `50% ${top + tall / 2}px`;
    };
    const scene = runScene(root, (_, now) => {
      if (ribs === undefined) {
        ribs = createRibs(canvas, plain);
        if (!ribs) plain();
        w = 0;
      }
      fit();
      const box = root.getBoundingClientRect(), lead = h * 0.42;
      const seen = box.top < window.innerHeight && box.bottom > 0;
      // Không cuộn thì màu chỉ trôi chậm, vẽ nửa số khung hình là đủ cho đỡ tốn pin.
      if (box.top === lastTop && now - lastDraw < 0.03) return seen;
      lastTop = box.top;
      lastDraw = now;
      const p = still ? 1 : clamp01((BAR + lead - box.top) / (box.height - h + lead));
      const leave = still ? 0 : clamp01((BAR + h - box.bottom) / footer);
      copy.style.transform = leave > 0 ? `translateY(${(rest.y * leave).toFixed(1)}px) scale(${(1 + (rest.scale - 1) * leave).toFixed(4)})` : "";
      ribs?.draw({ x: form.x(), y: form.y(p) + rest.y * leave * 0.5, halfW: form.halfW(p), halfH: form.halfH(p), round: Math.min(form.halfW(p), form.halfH(p), h * 0.62), depth: form.depth(p), crisp: form.crisp(p), cool: form.cool(p), rib: form.rib(p), lens: form.lens(p), bend: form.bend(p), sway: form.sway(p), time: still ? 0 : now });

      const show = seg(p, BEATS.name), out = smooth(seg(p, BEATS.nameOut));
      name.style.visibility = show > 0 && out < 1 ? "visible" : "hidden";
      name.style.opacity = (1 - out).toFixed(3);
      name.style.transform = `translate(-50%, -50%) scale(${(0.82 + 0.18 * smooth(show) + out * 0.9).toFixed(4)})`;
      name.style.setProperty("--x", `${(show * 130).toFixed(1)}%`);

      const next = p > BEATS.open;
      if (next !== opened) {
        opened = next;
        setOpen(next);
      }
      return !still && seen;
    });
    // Đổi ngôn ngữ hay chữ vừa tải xong cũng làm câu cuối và chân trang cao thấp khác đi, nên đo lại cả ba.
    const sized = new ResizeObserver(() => {
      w = 0;
      scene.wake();
    });
    for (const element of [view, root.nextElementSibling, ...copy.children]) if (element) sized.observe(element);
    return () => {
      scene.stop();
      sized.disconnect();
      ribs?.dispose();
    };
  }, []);

  // Số Zalo tự gõ ra mỗi lần cảnh mở.
  useEffect(() => {
    if (!open || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let count = 0;
    const timer = window.setInterval(() => {
      count += 1;
      setTyped(Math.max(0, count - 9));
      if (count - 9 >= ZALO.length) window.clearInterval(timer);
    }, 85);
    return () => window.clearInterval(timer);
  }, [open]);

  const words = title[0].normalize("NFC").split(" ");
  let letter = 0;
  return (
    <section ref={rootRef} className="finale" data-open={open || undefined}>
      <div className="finale-view">
        <canvas className="finale-canvas" aria-hidden="true" />
        <span className="finale-name" aria-hidden="true">StorePublish</span>
        <div className="finale-copy" style={{ "--n": title[0].length, "--m": halfLine(words) } as CSSProperties}>
          <h2 aria-label={title[0]}>
            {words.map((word, index) => (
              <span className="finale-word" key={index} aria-hidden="true">
                {Array.from(word).map((char) => <i key={letter} style={{ "--i": letter++ } as CSSProperties}>{char}</i>)}
              </span>
            ))}
          </h2>
          <p>{title[1]}</p>
          <a className="finale-zalo" href="https://zalo.me/0387412607" target="_blank" rel="noopener noreferrer" aria-label={lang === "vi" ? `Nhắn Zalo ${ZALO}` : `Message us on Zalo ${ZALO}`}>
            <span aria-hidden="true">Zalo <b>{ZALO.slice(0, typed)}<i className="finale-caret" /><u>{ZALO.slice(typed)}</u></b></span>
            <span className="finale-go" aria-hidden="true"><ArrowUp size={20} strokeWidth={2.4} /></span>
          </a>
        </div>
      </div>
    </section>
  );
}
