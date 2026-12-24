"use client";

import { useEffect, useRef } from "react";
import SectionTitle from "../SectionTitle";
import { sharpness } from "../gl/kit";
import type { Vec3 } from "../gl/space";
import { runScene } from "../lower/scene";
import { clamp01, seg, smooth } from "../stage/timeline";
import { aim, spin, type Block, type Blocks } from "./blocks";
import PackCard from "./PackCard";
import { BUILDS } from "./packs";
import { roll, type Seat } from "./stage";
import { borrow } from "./supply";
import "./quote.css";

type BuildsProps = {
  language: "vi" | "en";
  title: string;
  lead: string;
  select: string;
  onPick: (tab: string | null) => void;
};

const STAGED = "(prefers-reduced-motion: no-preference) and (min-width: 900px)";
/** Mốc bắt đầu lăn của từng khối: khối đứng trong đi trước, khối đứng ngoài theo sau. */
const STARTS = [0.2, 0, 0.07, 0.27];

// Bốn dịch vụ phát triển: bốn khối lăn vào từ hai bên, dừng trên cột chữ của mình rồi bật lên; đưa chuột vào cột nào thì khối đó bung ra xem ruột.
// Màn hình hẹp dùng ảnh chụp sẵn của chính các khối này.
export default function Builds({ language, title, lead, select, onPick }: BuildsProps) {
  const rootRef = useRef<HTMLElement>(null);
  const pick = language === "vi" ? 0 : 1;

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const staged = window.matchMedia(STAGED);
    let stop: (() => void) | null = null, gone = false;
    const begin = async () => {
      stop?.();
      stop = null;
      delete root.dataset.live;
      if (!staged.matches) return;
      const loan = borrow();
      stop = loan.release;
      const blocks = await loan.ready;
      if (gone || stop !== loan.release || !blocks) return;
      const end = play(root, blocks);
      stop = () => {
        end();
        loan.release();
      };
    };
    const seen = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      seen.disconnect();
      void begin();
    }, { rootMargin: "120% 0px" });
    seen.observe(root);
    const again = () => void begin();
    staged.addEventListener("change", again);
    return () => {
      gone = true;
      seen.disconnect();
      staged.removeEventListener("change", again);
      stop?.();
    };
  }, []);

  return (
    <section ref={rootRef} className="builds" aria-labelledby="builds-title">
      <header className="packs-head" id="builds-title">
        <SectionTitle text={title} ink />
        <p>{lead}</p>
      </header>
      <ul className="packs-list">
        {BUILDS.map((pack) => (
          <PackCard key={pack.id} pack={pack} pick={pick} select={select} onPick={() => onPick(pack.tab)} />
        ))}
      </ul>
      <canvas className="builds-canvas" aria-hidden="true" />
    </section>
  );
}

function play(root: HTMLElement, blocks: Blocks) {
  const canvas = root.querySelector("canvas")!, cards = Array.from(root.querySelectorAll<HTMLElement>(".pack"));
  let width = 0, height = 0, seats: Seat[] = [], over = -1, time = 0, last = NaN;
  const open = BUILDS.map(() => 0);
  root.dataset.live = "";
  const fit = () => {
    const frame = root.getBoundingClientRect(), boxes = cards.map((card) => card.querySelector(".pack-seat")!.getBoundingClientRect());
    width = root.clientWidth;
    height = Math.round(boxes[0].bottom - frame.top + 130);
    canvas.style.height = `${height}px`;
    seats = boxes.map((box) => ({ x: box.left + box.width / 2 - frame.left, y: box.bottom - frame.top, unit: Math.min(box.width / 1.7, box.height / 1.25) }));
    last = NaN;
  };
  const scene = runScene(root, (dt) => {
    // 0 lúc chân hàng khối vừa ló lên đáy màn hình, 1 lúc nó lên tới giữa.
    const foot = root.getBoundingClientRect().top + seats[0].y, p = clamp01((window.innerHeight * 1.05 - foot) / (window.innerHeight * 0.52));
    let busy = false;
    open.forEach((value, index) => {
      const next = value + ((index === over ? 1 : 0) - value) * (1 - Math.exp(-dt * 7));
      if (Math.abs(next - value) > 0.0004) busy = true;
      open[index] = Math.abs(next) < 0.001 ? 0 : next;
    });
    if (p === last && !busy && over < 0) return false;
    last = p;
    time += dt;
    const unit = seats[0].unit, x = width / 2, y = seats[0].y;
    const shown: Block[] = seats.map((seat, index) => {
      const from = STARTS[index], at = (seat.x - x) / unit, left = index < 2, wide = open[index];
      const turns = Math.ceil(x / unit + 1 - Math.abs(at)) * (1 - smooth(seg(p, [from, from + 0.6])));
      const lying = turns > 0.001 ? roll(at, left ? -1 : 1, turns) : { at: [at, 0.5 + wide * 0.16, wide * -0.25] as Vec3, turn: spin([0, 1, 0], wide * 0.72) };
      return { kind: BUILDS[index].blocks[0], ...lying, on: smooth(seg(p, [from + 0.58, from + 0.72])), open: wide * 0.5 };
    });
    blocks.draw(canvas, width, height, sharpness(width, height), { ...aim(width, height, unit, x, y, 0.2, 0), blocks: shown, time });
    return busy || over >= 0;
  });
  const enter = cards.map((card, index) => {
    const on = () => {
      over = index;
      scene.wake();
    };
    const off = () => {
      over = -1;
      scene.wake();
    };
    card.addEventListener("pointerenter", on);
    card.addEventListener("pointerleave", off);
    return () => {
      card.removeEventListener("pointerenter", on);
      card.removeEventListener("pointerleave", off);
    };
  });
  const sized = new ResizeObserver(() => requestAnimationFrame(() => {
    fit();
    scene.wake();
  }));
  fit();
  sized.observe(root);
  return () => {
    enter.forEach((drop) => drop());
    sized.disconnect();
    scene.stop();
    delete root.dataset.live;
  };
}
