"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import { keepSharp } from "../../gl/kit";
import { onScreen } from "../../gl/space";
import { BAR, runScene } from "../../lower/scene";
import type { BrandWork } from "../data";
import { corners, direct, LONG, PACE, SHEETS, telling, type SheetName } from "./desk";
import { createPress } from "./paper";
import { writeInks, writeWords } from "./prints";
import "./brand.css";

type Language = "vi" | "en";

/** Có hiệu ứng khi người xem không tắt chuyển động và màn hình đủ cao; điều kiện này viết lại y hệt trong brand.css. */
const STAGED = "(prefers-reduced-motion: no-preference) and (min-height: 541px)";
const localize = (value: string, language: Language) => value.split("|||")[language === "vi" ? 0 : 1] ?? value.split("|||")[0];
const nameOf = (src: string) => src.split("/").pop()!.replace(".webp", "") as SheetName;
/** Bản nét để mở ra xem riêng. */
const fullOf = (name: string) => `/brand/full/${name}.webp`;

// Khu Nhận diện thương hiệu: giấy in thật nằm trên bàn dưới nắng cửa sổ (paper.ts vẽ, desk.ts là kịch bản).
// Rê chuột lên tờ nào thì tờ ấy nhấc lên, bấm vào thì mở bản nét ở thẻ mới.
export default function BrandTable({ brands, language }: { brands: BrandWork[]; language: Language }) {
  const rootRef = useRef<HTMLElement>(null);
  const pressRef = useRef<ReturnType<typeof createPress>>(null);
  const pointed = useRef<SheetName | null>(null);
  const [near, setNear] = useState(false);
  const t = (vi: string, en: string) => (language === "vi" ? vi : en);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const seen = new IntersectionObserver(([entry]) => entry.isIntersecting && setNear(true), { rootMargin: "450% 0px" });
    seen.observe(root);
    return () => seen.disconnect();
  }, []);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || !near) return;
    const staged = window.matchMedia(STAGED);
    // Mất bộ vẽ rồi thì ở lại bản đứng yên: canvas ấy không vẽ lại được nữa.
    let stop: (() => void) | null = null, lost = false;
    const plain = () => {
      stop?.();
      stop = null;
      root.dataset.mode = "plain";
    };
    const begin = () => {
      if (!staged.matches || lost) return plain();
      stop?.();
      root.dataset.mode = "live";
      pressRef.current ??= createPress(root.querySelector("canvas")!, window.innerWidth <= 760, () => {
        lost = true;
        plain();
      });
      if (!pressRef.current) return plain();
      for (const { name } of SHEETS) pressRef.current.load(name, false);
      stop = run(root, pressRef.current, pointed);
    };
    begin();
    staged.addEventListener("change", begin);
    return () => {
      staged.removeEventListener("change", begin);
      stop?.();
    };
  }, [near]);

  // Tên khu sơn trên mặt bàn và các thẻ màu viết bằng đúng phông của trang.
  const heading = t("Nhận diện thương hiệu", "Brand identity");
  useEffect(() => {
    const root = rootRef.current;
    if (!root || !near) return;
    let gone = false;
    const family = getComputedStyle(root).fontFamily, lines = language === "vi" ? ["Nhận diện", "thương hiệu"] : ["Brand", "identity"];
    void document.fonts.load(`760 100px ${family}`, `${lines.join("")}#0123456789ABCDEF`).catch(() => undefined).then(() => {
      const press = pressRef.current;
      if (gone || !press) return;
      const words = writeWords(lines, family, window.innerWidth <= 760);
      if (words) press.write("words", words);
      for (const [ink, card] of writeInks(family)) if (!press.ready(ink)) press.say(ink, card);
    });
    return () => {
      gone = true;
    };
  }, [language, near]);

  const point = (name: SheetName | null) => {
    pointed.current = name;
  };

  return (
    <section ref={rootRef} className="prints" data-mode="live" aria-labelledby="prints-title" style={{ "--long": LONG * PACE } as CSSProperties}>
      <div className="prints-stage">
        <div className="prints-view">
          <h3 id="prints-title" className="films-title">{heading}</h3>
          <canvas className="prints-canvas" aria-hidden="true" />
          {brands.filter((brand) => brand.gallery?.length).map((brand) => (
            <article className="prints-tell" key={brand.name}>
              <h4>{brand.name}</h4>
              <p>{localize(brand.desc, language)}</p>
              <ul>
                {brand.gallery?.map(({ src, label }) => {
                  const name = nameOf(src);
                  return (
                    <li key={src}>
                      <a href={fullOf(name)} target="_blank" rel="noopener noreferrer" onPointerEnter={() => point(name)} onPointerLeave={() => point(null)} onFocus={() => point(name)} onBlur={() => point(null)}>
                        <Image src={src} alt="" width={800} height={566} sizes="(max-width: 760px) 90vw, 30vw" />
                        <span>{localize(label, language)} <ArrowUpRight size={15} aria-hidden="true" /></span>
                      </a>
                    </li>
                  );
                })}
              </ul>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function run(root: HTMLElement, press: NonNullable<ReturnType<typeof createPress>>, pointed: { current: SheetName | null }) {
  const view = root.querySelector<HTMLElement>(".prints-view")!, canvas = root.querySelector("canvas")!, tells = Array.from(root.querySelectorAll<HTMLElement>(".prints-tell"));
  const aim = { x: 0, y: 0 }, sway = { x: 0, y: 0 }, lift = new Map<SheetName, number>();
  const mouse = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  let width = 0, height = 0, upright = false, time = 0, at = -200, under: SheetName | null = null;

  /** Tờ nằm trên cùng dưới con trỏ; chỉ tính khi giấy đã nằm yên. */
  const sheetAt = (x: number, y: number) => {
    if (Math.max(telling(at, 0), telling(at, 1)) < 0.6) return null;
    const { look, papers } = direct(at, upright, time, [sway.x, sway.y], () => 0), { view: matrix } = press.sight(look);
    for (const paper of [...papers].reverse()) {
      if (!SHEETS.some(({ name }) => name === paper.name)) continue;
      const quad = corners(paper).map((corner) => onScreen(matrix, corner)).map(([u, v]) => [u * width, v * height]);
      if (quad.every(([ax, ay], i) => {
        const [bx, by] = quad[(i + 1) % 4];
        return (bx - ax) * (y - ay) - (by - ay) * (x - ax) >= 0;
      })) return paper.name as SheetName;
    }
    return null;
  };

  // Bóng nắng trên giấy tính nặng hơn hẳn các cảnh khác: vẽ quá chừng này điểm ảnh thì tới máy khoẻ cũng tụt nhịp.
  const { fit, beat } = keepSharp(press.resize, 2.6e6);
  const scene = runScene(root, (dt) => {
    if (view.clientWidth !== width || view.clientHeight !== height) {
      width = view.clientWidth;
      height = view.clientHeight;
      upright = width < height * 0.95;
      fit(width, height);
    }
    const gone = ((BAR - root.getBoundingClientRect().top) / (height + BAR)) * 100;
    at = gone > 0 ? gone / PACE : gone;
    for (const { name, set, close } of SHEETS) if (at > (set ? 60 : -150)) press.load(name, close);
    tells.forEach((tell, index) => {
      const on = telling(at, index);
      tell.style.setProperty("--on", on.toFixed(3));
      tell.toggleAttribute("data-on", on > 0.02);
    });
    if (gone < -104 || gone > LONG * PACE + 104) return false;

    const ease = 1 - Math.exp(-dt * 4), quick = 1 - Math.exp(-dt * 9);
    sway.x += (aim.x - sway.x) * ease;
    sway.y += (aim.y - sway.y) * ease;
    time += dt;
    const up = pointed.current ?? under;
    for (const { name } of SHEETS) lift.set(name, (lift.get(name) ?? 0) + ((name === up ? 1 : 0) - (lift.get(name) ?? 0)) * quick);
    beat(dt);
    press.draw(direct(at, upright, time, [sway.x + Math.sin(time * 0.42) * 0.12, sway.y + Math.sin(time * 0.31 + 1) * 0.1], (name) => lift.get(name) ?? 0));
    return true;
  });

  const move = (event: PointerEvent) => {
    aim.x = (event.clientX / window.innerWidth - 0.5) * 2;
    aim.y = (0.5 - event.clientY / window.innerHeight) * 2;
  };
  const inside = (event: MouseEvent) => {
    const box = canvas.getBoundingClientRect();
    return sheetAt(event.clientX - box.left, event.clientY - box.top);
  };
  const over = (event: PointerEvent) => {
    under = inside(event);
    canvas.style.cursor = under ? "pointer" : "";
  };
  const leave = () => {
    under = null;
  };
  const open = (event: MouseEvent) => {
    const name = inside(event);
    if (name) window.open(fullOf(name), "_blank", "noopener");
  };
  if (mouse) {
    window.addEventListener("pointermove", move, { passive: true });
    canvas.addEventListener("pointermove", over);
    canvas.addEventListener("pointerleave", leave);
  }
  canvas.addEventListener("click", open);
  // Cuộn đi xa thì trả lại bộ nhớ hình, quay lại mới nạp.
  const away = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) for (const { name } of SHEETS) press.drop(name);
  }, { rootMargin: "520% 0px" });
  away.observe(root);
  return () => {
    scene.stop();
    away.disconnect();
    window.removeEventListener("pointermove", move);
    canvas.removeEventListener("pointermove", over);
    canvas.removeEventListener("pointerleave", leave);
    canvas.removeEventListener("click", open);
    tells.forEach((tell) => {
      tell.removeAttribute("style");
      tell.removeAttribute("data-on");
    });
  };
}
