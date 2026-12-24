"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import Image from "next/image";
import SectionTitle from "../SectionTitle";
import { clamp01, mix, smooth } from "../stage/timeline";
import { BAR, runScene } from "./scene";
import { serviceGroups } from "./services";
import { tiles } from "./tiles";
import "./lower.css";

type ServicesStageProps = { lang: "vi" | "en"; title: string; lead: string };

/** Quãng cuộn từng đoạn, tính theo chiều cao khung nhìn. */
const PACE = {
  /** Tiêu đề và các thẻ bung ra, từ lúc vào khu tới lúc nhường chỗ cho danh sách. */
  intro: 0.76,
  /** Dừng ở mỗi nhóm dịch vụ, chưa kể đoạn cuộn hết danh sách của nhóm. */
  hold: 0.52,
  /** Trong đoạn dừng, bấy nhiêu đầu tiên danh sách đứng yên cho kịp đọc. */
  settle: 0.16,
  /** Nghỉ sau nhóm cuối. */
  tail: 0.12,
};

/** Tầm nhìn phối cảnh của các thẻ, bằng `perspective` của .svc-field. */
const LENS = 1200;

/** Máy bật giảm chuyển động hoặc màn hình quá thấp (điện thoại nằm ngang): bỏ sân khấu, dùng thẻ bấm và danh sách phẳng. */
const FLAT = "(prefers-reduced-motion: reduce), (max-height: 540px)";
const watchFlat = (notify: () => void) => {
  const query = window.matchMedia(FLAT);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
};

const ease = (value: number, goal: number, dt: number, speed: number) => {
  const next = goal + (value - goal) * Math.exp(-speed * dt);
  return Math.abs(next - goal) < 0.0004 ? goal : next;
};

// Khu "Chi tiết toàn bộ dịch vụ": sản phẩm thật bung ra quanh tiêu đề rồi bay vượt qua người xem, sau đó bảy nhóm dịch vụ
// lần lượt trượt lên như một cuộn phim. Cuộn trang tới đâu thì tới nhóm đó, danh sách dài thì tự trôi theo.
// Mọi thứ đứng trên một khung nhìn dính dưới thanh menu; chiều cao khu do `fit` đo theo số dịch vụ.
export default function ServicesStage({ lang, title, lead }: ServicesStageProps) {
  const rootRef = useRef<HTMLElement>(null);
  const startsRef = useRef<number[]>([]);
  const [active, setActive] = useState(0);
  const flat = useSyncExternalStore(watchFlat, () => window.matchMedia(FLAT).matches, () => false);
  const pick = lang === "vi" ? 0 : 1;

  useEffect(() => {
    const root = rootRef.current;
    if (!root || flat) return;
    const one = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
    const all = (selector: string) => Array.from(root.querySelectorAll<HTMLElement>(selector));
    const view = one(".svc-view"), intro = one(".svc-intro"), head = one(".svc-head"), body = one(".svc-body"), list = one(".svc-list"), dot = one(".svc-dot"), frameBox = one(".svc-window");
    const cards = all(".svc-tile"), rows = all(".svc-list li"), panels = all(".svc-panel"), sheets = all(".svc-rows"), paints = all(".svc-paint");
    const count = panels.length;

    let w = 0, h = 0, panelH = 0, wheel = false;
    let over: number[] = [], start: number[] = [], length: number[] = [], rowY: number[] = [];
    let spots: ([x: number, y: number] | null)[] = [];
    let near = 0, far = 0, pos = -1, speed = 0, shown = 0;
    const mouse = { x: 0, y: 0, toX: 0, toY: 0 };

    const fit = () => {
      w = view.clientWidth;
      h = view.clientHeight;
      panelH = frameBox.clientHeight;
      wheel = getComputedStyle(list).getPropertyValue("--wheel").trim() === "1";
      over = sheets.map((sheet) => Math.max(0, sheet.offsetHeight - panelH));
      length = over.map((extra) => h * PACE.hold + extra);
      let at = h * PACE.intro;
      start = length.map((size) => (at += size) - size);
      startsRef.current = start;
      rowY = rows.map((row) => row.offsetTop + row.offsetHeight / 2);
      root.style.height = `${Math.round(at + h * PACE.tail + h)}px`;
      // Màn hình dọc mà thấp thì tiêu đề chiếm nhiều chỗ: thẻ nào lấn vào chữ thì lùi ra xa tâm.
      const clear = head.offsetHeight / 2 + 12;
      spots = cards.map((card, index) => {
        const spot = wheel ? tiles[index].tall : tiles[index].wide;
        card.style.display = spot ? "" : "none";
        if (!spot) return null;
        const x = (spot[0] / 100) * w, y = (spot[1] / 100) * h;
        return [x, wheel ? Math.sign(y) * Math.max(Math.abs(y), clear + card.offsetHeight / 2) : y];
      });
    };

    const scene = runScene(root, (dt, now) => {
      const s = BAR - root.getBoundingClientRect().top;

      // Đoạn đầu: thẻ bay từ rất xa tới, dừng thành vòng quanh tiêu đề, rồi lao qua hai bên người xem.
      const nearGoal = clamp01((s + h * 0.6) / (h * 0.62)), farGoal = clamp01((s - h * 0.32) / (h * 0.52));
      near = ease(near, nearGoal, dt, 5.5);
      far = ease(far, farGoal, dt, 9);
      const introOn = near > 0 && far < 1;
      intro.style.visibility = introOn ? "visible" : "hidden";
      if (introOn) {
        mouse.x = ease(mouse.x, mouse.toX, dt, 4);
        mouse.y = ease(mouse.y, mouse.toY, dt, 4);
        cards.forEach((card, index) => {
          const tile = tiles[index], spot = spots[index];
          if (!spot) return;
          const lag = ((index * 7) % cards.length) / cards.length;
          const t = clamp01(near * 1.5 - lag * 0.5), come = 1 - (1 - t) ** 3, go = clamp01(far * 1.25 - lag * 0.25);
          const z = mix(-4600, tile.depth, come) + go * go * 1500;
          const flatten = 1 - tile.depth / LENS; // trừ phần phối cảnh đẩy ra, để thẻ dừng đúng chỗ ghi trong tiles.ts
          const x = spot[0] * flatten * (1 + go * 0.35) + mouse.x * (tile.depth + 90) * 0.12;
          const y = spot[1] * flatten * (1 + go * 0.35) + mouse.y * (tile.depth + 90) * 0.1 + Math.sin(now * 0.7 + index * 1.9) * 5 * come;
          card.style.transform = `translate(-50%, -50%) translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, ${z.toFixed(1)}px) rotateY(${((-spot[0] / w) * 34 * come + (1 - come) * 40).toFixed(2)}deg) rotateX(${((spot[1] / h) * 30 * come).toFixed(2)}deg)`;
          card.style.opacity = (clamp01(t * 6) * (1 - smooth(clamp01((go - 0.45) / 0.45)))).toFixed(3);
          card.style.setProperty("--tint", (1 - smooth(clamp01((t - 0.55) / 0.45))).toFixed(3));
        });
        const leave = smooth(clamp01((far - 0.06) / 0.4));
        head.style.opacity = (1 - leave).toFixed(3);
        head.style.transform = `scale(${(1 + far * far * 0.5).toFixed(4)})`;
      }

      // Nhóm đang xem: -1 là chưa tới nhóm nào. Gần hết một nhóm thì khung nhích lên báo trước, sang nhóm mới thì trượt hẳn.
      let index = -1;
      while (index < count - 1 && s >= start[index + 1] - h * 0.2) index += 1;
      const end = index < 0 ? 0 : start[index] + length[index] - h * 0.2;
      const pull = index >= 0 && index < count - 1 ? smooth(clamp01((s - end + h * 0.14) / (h * 0.14))) * 0.05 : 0;
      const goal = index + pull;
      for (let step = 0; step < 2; step += 1) {
        speed += (-2 * 9.5 * speed - 9.5 * 9.5 * (pos - goal)) * (dt / 2);
        pos += speed * (dt / 2);
      }
      const resting = Math.abs(pos - goal) < 0.0006 && Math.abs(speed) < 0.004;
      if (resting) {
        pos = goal;
        speed = 0;
      }
      if (index >= 0 && index !== shown) {
        shown = index;
        setActive(index);
      }

      const seen = clamp01(pos + 1);
      body.style.visibility = seen > 0.002 ? "visible" : "hidden";
      rows.forEach((row, i) => {
        if (wheel) {
          const angle = (i - pos) * 34, turn = (angle * Math.PI) / 180, facing = Math.cos(turn);
          row.style.visibility = Math.abs(angle) < 78 ? "visible" : "hidden";
          row.style.opacity = (smooth(clamp01((facing - 0.3) / 0.6)) * smooth(seen)).toFixed(3);
          row.style.transform = `translateY(-50%) translate3d(0, ${(Math.sin(turn) * 74).toFixed(1)}px, ${((facing - 1) * 74).toFixed(1)}px) rotateX(${(-angle).toFixed(1)}deg)`;
        } else {
          const come = smooth(clamp01(seen * 1.7 - i * 0.1));
          row.style.opacity = come.toFixed(3);
          row.style.transform = `translate3d(0, ${((1 - come) * 90).toFixed(1)}px, 0)`;
        }
      });
      const at = Math.min(count - 1, Math.max(0, pos)), from = Math.floor(at), part = at - from;
      const dotY = wheel ? list.clientHeight / 2 : mix(rowY[from], rowY[Math.min(count - 1, from + 1)], part);
      const hop = Math.sin(part * Math.PI), rush = Math.min(1, Math.abs(speed) * 0.14);
      dot.style.transform = `translate3d(${(hop * -15).toFixed(1)}px, ${dotY.toFixed(1)}px, 0) scale(${((1 - rush * 0.34) * smooth(seen)).toFixed(3)}, ${((1 + rush * 0.9) * smooth(seen)).toFixed(3)})`;

      panels.forEach((panel, i) => {
        const d = i - pos, close = Math.abs(d) < 1.12;
        panel.toggleAttribute("data-near", close);
        if (!close) return;
        const t = clamp01((s - start[i] + h * 0.2) / length[i]);
        panel.style.transform = wheel
          ? `translate3d(0, ${(d * (panelH + 12)).toFixed(1)}px, 0)`
          : `translate3d(0, ${(d * (panelH + 44)).toFixed(1)}px, 0) rotateX(${(-d * 12).toFixed(2)}deg) scale(${(1 - Math.abs(d) * 0.06).toFixed(4)})`;
        const slide = over[i] > 0 ? Math.min(over[i], Math.max(0, s - start[i] + h * (0.2 - PACE.settle) - h * 0.04)) : (t - 0.5) * 26;
        sheets[i].style.transform = `translate3d(0, ${(-slide).toFixed(1)}px, 0)`;
        paints[i].style.transform = `translate3d(0, ${((0.5 - t) * 9).toFixed(2)}%, 0) rotate(${(i * 47 + t * 38).toFixed(2)}deg)`;
      });
      return introOn || !resting || near !== nearGoal || far !== farGoal;
    });

    // Đo ngay từ đầu chứ không đợi cuộn tới: chiều cao khu có đúng thì bấm "Liên hệ" ở menu mới tới đúng chỗ.
    fit();
    let queued = 0;
    const sized = new ResizeObserver(() => {
      cancelAnimationFrame(queued);
      queued = requestAnimationFrame(() => {
        fit();
        scene.wake();
      });
    });
    for (const element of [view, frameBox, ...sheets]) sized.observe(element);
    const point = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      mouse.toX = event.clientX / window.innerWidth - 0.5;
      mouse.toY = event.clientY / window.innerHeight - 0.5;
    };
    window.addEventListener("pointermove", point, { passive: true });
    return () => {
      scene.stop();
      sized.disconnect();
      cancelAnimationFrame(queued);
      window.removeEventListener("pointermove", point);
      root.style.height = "";
      for (const element of [intro, head, body, dot, ...cards, ...rows, ...panels, ...sheets, ...paints]) element.removeAttribute("style");
    };
  }, [flat]);

  const open = (index: number) => {
    const root = rootRef.current;
    if (flat || !root) {
      setActive(index);
      return;
    }
    const top = window.scrollY + root.getBoundingClientRect().top - BAR + startsRef.current[index] + 2;
    if (window.portfolioLenis) window.portfolioLenis.scrollTo(top);
    else window.scrollTo({ top, behavior: "smooth" });
  };

  return (
    <section id="services" ref={rootRef} className="svc" data-flat={flat || undefined}>
      <div className="svc-view">
        <div className="svc-intro">
          <div className="svc-field" aria-hidden="true">
            {tiles.map((tile, index) => (
              <span className={`svc-tile svc-tile--${tile.kind}`} key={index}>
                {typeof tile.src === "number" ? serviceGroups[tile.src].label[pick] : <Image src={tile.src} alt="" fill sizes="(max-width: 860px) 130px, 220px" />}
              </span>
            ))}
          </div>
          <div className="svc-head">
            <SectionTitle text={title} ink />
            <p className="section-lead">{lead}</p>
          </div>
        </div>

        <div className="svc-body">
          <div className="svc-list">
            <ol>
              {serviceGroups.map((group, index) => (
                <li key={group.id}>
                  <button type="button" aria-current={index === active || undefined} onClick={() => open(index)}>{group.label[pick]}</button>
                </li>
              ))}
            </ol>
            <span className="svc-dot" aria-hidden="true" />
          </div>
          <div className="svc-window">
            {serviceGroups.map((group, index) => (
              <article className="svc-panel" key={group.id} data-on={index === active || undefined} aria-label={group.label[pick]}>
                <div className="svc-paint" aria-hidden="true" />
                <ul className="svc-rows">
                  {group.rows.map((row, i) => (
                    <li className="svc-cell" key={row.name[0]} style={{ "--i": i } as CSSProperties}>
                      <h3>{row.name[pick]}</h3>
                      <p>{row.detail[pick]}</p>
                      <strong>{row.price[pick]}</strong>
                    </li>
                  ))}
                  {group.note && <li className="svc-cell svc-cell--note" style={{ "--i": group.rows.length } as CSSProperties}>{group.note[pick]}</li>}
                </ul>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
