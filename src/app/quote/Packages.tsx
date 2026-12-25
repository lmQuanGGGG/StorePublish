"use client";

import { useEffect, useRef } from "react";
import SectionTitle from "../SectionTitle";
import { pacer, sharpness } from "../gl/kit";
import { BAR, runScene } from "../lower/scene";
import { clamp01, mix, seg, smooth } from "../stage/timeline";
import type { Blocks } from "./blocks";
import PackCard, { PackGets } from "./PackCard";
import { PACKS, type Choice } from "./packs";
import { FLIPS, LINE_UP, packs, TURNS, type Seat } from "./stage";
import { borrow } from "./supply";
import "./quote.css";

type PackagesProps = {
  language: "vi" | "en";
  title: string;
  lead: string;
  select: string;
  onPick: (choice: Choice) => void;
};

const STAGED = "(prefers-reduced-motion: no-preference) and (min-height: 500px)";
/** Từ bề ngang này thì hàng bốn gói đứng ngay trong cảnh; hẹp hơn thì là danh sách nằm bên dưới. */
const WIDE = "(min-width: 900px) and (min-height: 600px)";
/** Màn hình hẹp dừng ở gói cuối, không có đoạn xếp hàng. */
const ONE_BY_ONE = 0.845;

/** Đi hết quãng [from, to] thì từ 0 lên 1 rồi về 0, có vào có ra. */
const visit = (p: number, [from, to]: readonly [number, number]) => ({ come: smooth(seg(p, [from, from + 0.035])), leave: smooth(seg(p, [to - 0.03, to])) });

// Bảng giá phát hành: mỗi gói là một cụm khối. Cuộn thì khối rơi, lăn, hít vào nhau thành gói lớn hơn (đường đi ở stage.ts),
// giá là dòng chữ khổng lồ đứng sau lưng khối. Cuối cảnh bốn gói đứng thành hàng kèm nút chọn.
// Máy không vẽ được hoặc người xem tắt hiệu ứng thì chỉ còn hàng bốn gói với ảnh chụp sẵn.
export default function Packages({ language, title, lead, select, onPick }: PackagesProps) {
  const rootRef = useRef<HTMLElement>(null);
  const pick = language === "vi" ? 0 : 1;

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const staged = window.matchMedia(STAGED), wide = window.matchMedia(WIDE);
    let stop: (() => void) | null = null, gone = false;
    // Đặt kiểu trình bày ngay từ đầu để khu này cao đúng cỡ, nếu không trang sẽ giật và menu nhảy sai chỗ.
    root.dataset.mode = !staged.matches ? "plain" : wide.matches ? "row" : "live";
    const begin = async () => {
      stop?.();
      stop = null;
      if (!staged.matches) {
        root.dataset.mode = "plain";
        return;
      }
      const loan = borrow();
      stop = loan.release;
      const blocks = await loan.ready;
      if (gone || stop !== loan.release) return;
      if (!blocks) {
        root.dataset.mode = "plain";
        return;
      }
      const end = play(root, blocks, wide.matches);
      stop = () => {
        end();
        loan.release();
      };
    };
    // Tới gần mới dựng, khỏi tốn máy lúc đang xem đầu trang.
    const seen = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      seen.disconnect();
      void begin();
    }, { rootMargin: "150% 0px" });
    seen.observe(root);
    const again = () => void begin();
    staged.addEventListener("change", again);
    wide.addEventListener("change", again);
    return () => {
      gone = true;
      seen.disconnect();
      staged.removeEventListener("change", again);
      wide.removeEventListener("change", again);
      stop?.();
    };
  }, []);

  const goTo = (index: number) => {
    const root = rootRef.current;
    if (!root) return;
    const [from, to] = TURNS[index], at = Number(root.dataset.start) + ((from + to) / 2) * Number(root.dataset.room);
    if (window.portfolioLenis) window.portfolioLenis.scrollTo(at);
    else window.scrollTo({ top: at, behavior: "smooth" });
  };

  return (
    <section ref={rootRef} className="packs" data-mode="live" aria-labelledby="packages-title">
      <span id="packages" className="packs-anchor" />
      <div className="packs-view">
        <header className="packs-head" id="packages-title">
          <SectionTitle text={title} ink />
          <p>{lead}</p>
        </header>
        <div className="packs-type" aria-hidden="true">
          {PACKS.map((pack) => (
            <span key={pack.id}>{Array.from(pack.price[pick]).map((char, index) => <b key={index}>{char}</b>)}</span>
          ))}
        </div>
        <canvas className="packs-canvas" aria-hidden="true" />
        <div className="packs-turns" aria-hidden="true">
          {PACKS.map((pack) => (
            <div key={pack.id} className="packs-turn">
              <div>
                {pack.badge ? <span className="pack-badge">{pack.badge[pick]}</span> : null}
                <strong>{pack.name[pick]}</strong>
                <p>
                  {pack.sub[pick]} <s>{pack.was?.[pick]}</s>
                </p>
              </div>
              <PackGets pack={pack} pick={pick} />
            </div>
          ))}
        </div>
        <div className="packs-rail">
          {PACKS.map((pack, index) => (
            <button key={pack.id} type="button" onClick={() => goTo(index)}>
              <span>{pack.name[pick]}</span> <b>{pack.price[pick]}</b>
            </button>
          ))}
        </div>
      </div>
      <ul className="packs-list" onFocusCapture={(event) => rootRef.current?.dataset.lined === undefined && event.target.scrollIntoView({ block: "center" })}>
        {PACKS.map((pack) => (
          <PackCard key={pack.id} pack={pack} pick={pick} select={select} onPick={() => onPick(pack.choice)} />
        ))}
      </ul>
    </section>
  );
}

function play(root: HTMLElement, blocks: Blocks, wide: boolean) {
  const find = <T extends HTMLElement>(selector: string) => Array.from(root.querySelectorAll<T>(selector));
  const view = root.querySelector<HTMLElement>(".packs-view")!, canvas = root.querySelector("canvas")!, list = root.querySelector<HTMLElement>(".packs-list")!;
  const type = root.querySelector<HTMLElement>(".packs-type")!, turns = find(".packs-turn"), rail = find(".packs-rail button"), seatBoxes = find(".pack-seat");
  let lines: HTMLElement[][] = [], width = 0, height = 0, room = 1, seats: Seat[] = [], shown = NaN, share = 1, before = 0;
  root.dataset.mode = wide ? "row" : "live";

  const fit = () => {
    width = view.clientWidth;
    height = view.clientHeight;
    room = Math.max(1, (wide ? root.offsetHeight : list.offsetTop) - height);
    root.dataset.start = String(Math.round(root.getBoundingClientRect().top + window.scrollY - BAR));
    root.dataset.room = String(room);
    lines = find(".packs-type > span").map((line) => Array.from(line.children) as HTMLElement[]);
    if (wide) {
      const frame = list.getBoundingClientRect();
      seats = seatBoxes.map((seat) => {
        const box = seat.getBoundingClientRect();
        return { x: box.left + box.width / 2 - frame.left, y: box.bottom - frame.top, unit: Math.min(box.width / 2.35, box.height / 2.2) };
      });
    }
    shown = NaN;
  };

  const beat = pacer((next) => {
    share = next;
    shown = NaN;
  });
  const scene = runScene(root, (_, now) => {
    const at = (BAR - root.getBoundingClientRect().top) / room, p = Math.min(1, at) * (wide ? 1 : ONE_BY_ONE);
    if (p === shown || p < -0.4) return false;
    beat(now - before);
    before = now;
    shown = p;
    blocks.draw(canvas, width, height, sharpness(width, height, 2, 6.4e6) * share, packs(p, width, height, seats));

    // Giá lật từng chữ một.
    const past = FLIPS.map((span) => seg(p, span)), out = smooth(seg(p, [LINE_UP[0] - 0.01, LINE_UP[0] + 0.05])), up = seg(p, [-0.12, 0.05]);
    lines.forEach((chars, index) => {
      const into = index ? past[index - 1] : up, away = index < 3 ? past[index] : wide ? out : 0;
      chars.forEach((char, k) => {
        const local = (t: number) => smooth(clamp01(t * 1.5 - (k / chars.length) * 0.5)), y = (1 - local(into)) - local(away);
        char.style.transform = `translate3d(0, ${(y * 106).toFixed(2)}%, 0)`;
        char.style.visibility = Math.abs(y) > 0.995 ? "hidden" : "visible";
      });
    });
    // Bộ khối càng cao thì dòng giá càng nép lên trên cho khỏi bị che.
    const lift = smooth(seg(p, [0.6, 0.72]));
    type.style.transform = `translate3d(0, ${(-lift * height * (wide ? 0.055 : 0.02)).toFixed(1)}px, 0) scale(${mix(1, 0.86, lift).toFixed(4)})`;

    turns.forEach((turn, index) => {
      const { come, leave: gone } = visit(p, TURNS[index]), leave = index === 3 && !wide ? 0 : gone;
      turn.style.opacity = String(come * (1 - leave));
      turn.style.transform = `translate3d(0, ${((1 - come) * 46 - leave * 46).toFixed(1)}px, 0)`;
      const [from, to] = [index ? TURNS[index][0] - 0.02 : 0, index < 3 ? TURNS[index + 1][0] - 0.02 : TURNS[3][1]];
      rail[index].style.setProperty("--run", seg(p, [from, to]).toFixed(4));
      rail[index].toggleAttribute("data-on", p >= from && p < to);
    });
    if (wide) {
      const lined = seg(p, [0.915, 0.99]);
      root.style.setProperty("--line", lined.toFixed(4));
      root.toggleAttribute("data-lined", lined > 0.85);
    }
    return false;
  });
  const sized = new ResizeObserver(() => requestAnimationFrame(() => {
    fit();
    scene.wake();
  }));
  fit();
  sized.observe(view);
  sized.observe(list);
  sized.observe(document.body);
  return () => {
    sized.disconnect();
    scene.stop();
  };
}
