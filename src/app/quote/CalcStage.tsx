"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { pacer, sharpness } from "../gl/kit";
import { BAR, runScene } from "../lower/scene";
import { mix, seg, smooth, track, type Span } from "../stage/timeline";
import { assemble, counted, PARKED, type Spot } from "./assembly";
import type { Blocks } from "./blocks";
import { stand, tell } from "./stand";
import { borrow } from "./supply";

const LIVE = "(prefers-reduced-motion: no-preference) and (min-height: 500px)";
/** Từ bề ngang này bảng tính chia hai cột (xem .calc-grid). */
const WIDE = "(min-width: 1100px)";

/** Từng nan trong cột trái: mỗi dòng lựa chọn, mỗi cụm điều khiển là một nan, lật ra khi cuộn tới. Cả tấm thẻ thì chỉ ngả nhẹ. */
const SLATS = ".calc-card, .calc-card .option, .calc-card .calc-field, .calc-card .calc-sub, .calc-factor > .dial, .calc-factor > .calc-factor-set, .calc-card textarea";

/** Trên điện thoại máy xoay theo chỗ của nó trên màn hình (1 là mép dưới, 0 là mép trên). */
const sway = track([[0, 0.34], [0.35, 0.06], [0.6, -0.2], [1, -1.05]]);

// Cảnh lắp bảng tính và mọi chuyển động theo tay cuộn của khu này: khối bay vào kệ, máy trượt vào cột phải,
// các dòng lựa chọn lật ra như bảng lật, tờ báo giá chạy ra từ khe máy. Chỉ đổi cách hiện ra, không đụng nội dung hay cách tính.
// `children` là tiêu đề của khu.
export default function CalcStage({ children }: { children: ReactNode }) {
  const runRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const run = runRef.current, calc = run?.closest<HTMLElement>(".calc");
    if (!run || !calc) return;
    const live = window.matchMedia(LIVE), wide = window.matchMedia(WIDE);
    let end: (() => void) | null = null;
    const begin = () => {
      end?.();
      end = live.matches ? play(calc, run, wide.matches) : null;
    };
    begin();
    live.addEventListener("change", begin);
    wide.addEventListener("change", begin);
    return () => {
      live.removeEventListener("change", begin);
      wide.removeEventListener("change", begin);
      end?.();
    };
  }, []);

  return (
    <div ref={runRef} className="calc-run">
      <div className="calc-view">
        {children}
        <canvas className="calc-flight" aria-hidden="true" />
      </div>
      <div className="calc-gap" />
    </div>
  );
}

function play(calc: HTMLElement, run: HTMLElement, wide: boolean) {
  const find = <T extends HTMLElement>(selector: string) => calc.querySelector<T>(selector)!;
  const view = find(".calc-view"), canvas = find<HTMLCanvasElement>(".calc-flight"), gap = find(".calc-gap"), pick = find(".calc-pick");
  const machine = find(".machine"), sum = find(".calc-sum"), slot = find(".paper-slot"), paper = find(".paper"), send = find(".calc-send"), tiles = Array.from(calc.querySelectorAll<HTMLElement>(".tiles button"));
  let blocks: Blocks | null = null, slats: { node: HTMLElement; top: number; fold: number }[] = [];
  let width = 0, height = 0, room = 0, roof = 0, rest = 1, slotTop = 0, share = 1, before = 0, drawn = NaN, gone = false;
  /** Quãng lật của nan, theo chiều cao màn hình. Màn hình hẹp có thanh tổng tiền che mép dưới nên lật ở cao hơn. */
  const turning: Span = wide ? [1.03, 0.77] : [0.97, 0.68];
  const beat = pacer((next) => {
    share = next;
    drawn = NaN;
  });

  const topIn = (node: HTMLElement) => {
    let top = 0;
    for (let at: HTMLElement | null = node; at && at !== calc; at = at.offsetParent as HTMLElement | null) top += at.offsetTop;
    return top;
  };
  const fit = () => {
    width = canvas.clientWidth;
    height = canvas.clientHeight || window.innerHeight - BAR;
    room = gap.offsetHeight;
    roof = view.offsetHeight - 12;
    rest = Math.max(1, calc.offsetHeight - room - height);
    // Cột phải dính theo màn hình nên offsetTop của nó đổi theo tay cuộn: đo từ đầu lưới (cột trái), rồi cộng chỗ của khe trong cột.
    slotTop = wide ? topIn(pick) + slot.getBoundingClientRect().top - sum.getBoundingClientRect().top : topIn(slot);
    const old = new Map(slats.map((slat) => [slat.node, slat]));
    slats = Array.from(calc.querySelectorAll<HTMLElement>(SLATS), (node) => ({ node, top: topIn(node), fold: old.get(node)?.fold ?? NaN }));
    drawn = NaN;
  };

  const scene = runScene(calc, (_, now) => {
    const past = BAR - calc.getBoundingClientRect().top, p = room ? past / room : 1, staged = room > 0 && blocks !== null && p < 1;
    const seen = machine.getBoundingClientRect(), frame = canvas.getBoundingClientRect();

    // Máy và số tiền.
    const at = (seen.top + seen.height / 2 - BAR) / height;
    stand.near = !wide || !staged || p > 0.82;
    stand.ready = wide ? !staged : seen.top - BAR < height * 0.78;
    stand.yaw = wide ? mix(PARKED, 0.36, smooth(seg(past - room, [0, rest]))) : sway(at);
    stand.count = wide ? 1 : smooth(seg(at, [0.98, 0.6]));

    // Cảnh lắp.
    calc.toggleAttribute("data-stage", staged);
    if (staged && p > -0.62 && p !== drawn) {
      beat(now - before);
      before = now;
      drawn = p;
      const seat: Spot | null = wide ? { x: seen.left + seen.width / 2 - frame.left, y: seen.bottom - 34 - frame.top, unit: stand.unit } : null;
      const sockets = tiles.map((tile): Spot => {
        const box = tile.firstElementChild!.getBoundingClientRect();
        return { x: box.left + box.width / 2 - frame.left, y: box.top + box.height * 0.574 - frame.top, unit: box.width * 0.755 };
      });
      const { shot, landed } = assemble(p, width, height, roof, seat, sockets);
      tell(blocks!, stand.read(counted(p)));
      blocks!.draw(canvas, width, height, sharpness(width, height, 2, 6.4e6) * share, shot);
      landed.forEach((value, index) => {
        tiles[index].style.setProperty("--land", value.toFixed(3));
        tiles[index].toggleAttribute("data-landed", value > 0.5);
      });
    } else if (!staged) {
      drawn = NaN; // các ô vừa bị đặt lại: quay vào đúng chỗ cũ cũng phải vẽ lại
      for (const tile of tiles) {
        tile.style.removeProperty("--land");
        if (room) tile.setAttribute("data-landed", "");
      }
    }

    // Các nan lật ra khi lên khỏi mép dưới màn hình.
    for (const slat of slats) {
      const fold = 1 - smooth(seg((slat.top - past) / height, turning));
      if (fold === slat.fold) continue;
      slat.fold = fold;
      slat.node.toggleAttribute("data-fold", fold > 0);
      slat.node.toggleAttribute("data-wait", fold > 0.12);
      if (fold > 0) slat.node.style.setProperty("--fold", fold.toFixed(4));
      else slat.node.style.removeProperty("--fold");
    }

    // Tờ báo giá chạy ra từ khe, in xong thì các nút gửi trồi lên.
    const out = wide && room ? seg(past - room, [-0.42 * height, -0.03 * height]) : seg((slotTop - past) / height, [0.97, 0.5]);
    paper.style.transform = out < 1 ? `translateY(${((out - 1) * 101).toFixed(2)}%)` : "";
    send.style.setProperty("--sent", smooth(seg(out, [0.72, 1])).toFixed(3));
    return false;
  });

  // Tới gần mới mượn bộ vẽ, khỏi tốn máy lúc đang xem đầu trang. Máy không vẽ được thì bỏ quãng dính, còn lại vẫn chạy.
  let loan: ReturnType<typeof borrow> | null = null;
  const seen = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    seen.disconnect();
    loan = borrow();
    void loan.ready.then((ready) => {
      if (gone) return;
      stand.said = "";
      blocks = ready;
      if (!ready) calc.removeAttribute("data-live");
      fit();
      scene.wake();
    });
  }, { rootMargin: "150% 0px" });
  seen.observe(calc);

  let queued = 0;
  const again = () => {
    cancelAnimationFrame(queued);
    queued = requestAnimationFrame(() => {
      fit();
      scene.wake();
    });
  };
  // Đổi nhóm dịch vụ là các dòng mới được dựng lại: gom nan và đo lại.
  const sized = new ResizeObserver(again), changed = new MutationObserver(again);
  for (const node of [run, view, pick, slot, document.body]) sized.observe(node);
  changed.observe(pick, { childList: true });
  fit();
  scene.wake();

  return () => {
    gone = true;
    cancelAnimationFrame(queued);
    seen.disconnect();
    sized.disconnect();
    changed.disconnect();
    scene.stop();
    loan?.release();
    calc.removeAttribute("data-stage");
    for (const { node } of slats) {
      node.removeAttribute("data-fold");
      node.removeAttribute("data-wait");
      node.style.removeProperty("--fold");
    }
    for (const tile of tiles) {
      tile.style.removeProperty("--land");
      tile.removeAttribute("data-landed");
    }
    paper.style.transform = "";
    send.style.removeProperty("--sent");
    Object.assign(stand, { yaw: 0, count: 1, ready: true, near: true });
  };
}
