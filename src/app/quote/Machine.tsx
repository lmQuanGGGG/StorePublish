"use client";

import { useEffect, useRef } from "react";
import { sharpness } from "../gl/kit";
import { runScene, type Scene } from "../lower/scene";
import { clamp01, smooth } from "../stage/timeline";
import { lens, PITCH } from "./assembly";
import { aim, spin, type Block, type Blocks } from "./blocks";
import { columnsOf } from "./dots";
import type { Kind } from "./kinds";
import { stand, tell } from "./stand";
import { borrow } from "./supply";
import "./quote.css";

type MachineProps = {
  /** Các khối đang chọn; khối nào mới có thì rơi xuống, khối nào bỏ đi thì nhảy lên rồi biến mất. */
  kinds: Kind[];
  amount: number;
  format: (amount: number) => string;
};

/** Một khối đang đứng trên máy hoặc đang bay. */
type Piece = { key: string; kind: Kind; x: number; y: number; fall: number; age: number; leaving: number };

const STEP = 1.012, METER = 1, PLATE = 0.366, GRAVITY = 24, LIT = 65, FOOT = 34;

/** Xếp khối thành từng hàng ba, hàng thiếu thì đứng giữa; các tấm mỏng (dịch vụ đi kèm) chồng lên hàng trên cùng. */
function stack(kinds: Kind[]) {
  const whole = kinds.filter((kind) => kind !== "addon"), plates = kinds.length - whole.length, spots: { key: string; kind: Kind; x: number; y: number }[] = [];
  const row = (count: number, k: number) => (k - (count - 1) / 2) * STEP;
  whole.forEach((kind, index) => {
    const line = Math.floor(index / 3), count = Math.min(3, whole.length - line * 3);
    spots.push({ key: kind, kind, x: row(count, index % 3), y: METER + 0.5 + line * STEP });
  });
  const lines = Math.ceil(whole.length / 3), wide = whole.length % 3 || 3, base = METER + lines * STEP;
  for (let index = 0; index < plates; index += 1) {
    const line = Math.floor(index / wide), count = Math.min(wide, plates - line * wide);
    spots.push({ key: `addon-${index}`, kind: "addon", x: row(count, index % wide), y: base + 0.18 + line * PLATE });
  }
  return { spots, high: base + Math.ceil(plates / wide) * PLATE };
}

/** Bề ngang một khối (px) để cả chồng vừa trong khung; chân máy cách mép dưới FOOT. */
const unitOf = (high: number, width: number, height: number) => Math.min(width / 3.5, (height - FOOT - 10) / (high + 0.35));

/** Số tiền viết vừa màn chấm: dài quá thì bỏ ký hiệu tiền. */
const fitted = (text: string) => (columnsOf(text).length <= LIT ? text : text.replace(/[^\d.,]/g, ""));

// Máy báo giá: thân máy có màn chấm hiện tổng tiền, chọn thêm dịch vụ nào thì khối của dịch vụ đó rơi xuống đứng trên máy.
// Góc xoay và lúc số chạy lên đi theo tay cuộn (stand.ts).
export default function Machine({ kinds, amount, format }: MachineProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null), wanted = useRef({ kinds, amount, format }), sceneRef = useRef<Scene | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    wanted.current = { kinds, amount, format };
    stand.read = (share) => fitted(format(share < 1 ? Math.round((amount * share) / 1000) * 1000 : amount));
    if (canvas) stand.unit = unitOf(stack(kinds).high, canvas.clientWidth, canvas.clientHeight);
    sceneRef.current?.wake();
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let end: (() => void) | null = null, gone = false;
    const loan = { release: () => undefined as void };
    const seen = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      seen.disconnect();
      const taken = borrow();
      loan.release = taken.release;
      void taken.ready.then((blocks) => {
        if (gone) return;
        if (!blocks) canvas.dataset.none = "";
        else end = play(canvas, blocks, wanted, sceneRef);
      });
    }, { rootMargin: "80% 0px" });
    seen.observe(canvas);
    return () => {
      gone = true;
      seen.disconnect();
      end?.();
      loan.release();
    };
  }, []);

  return <canvas ref={canvasRef} className="machine" aria-hidden="true" />;
}

function play(canvas: HTMLCanvasElement, blocks: Blocks, wanted: { current: MachineProps }, sceneRef: { current: Scene | null }) {
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const pieces = new Map<string, Piece>();
  let width = 0, height = 0, unit = 0, shown = 0, turned = NaN, time = 0, stale = true;
  const fit = () => {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    stand.unit = unitOf(stack(wanted.current.kinds).high, width, height);
    unit = 0;
    stale = true;
  };
  const scene = runScene(canvas, (dt) => {
    if (!stand.near) return false;
    const { kinds, amount } = wanted.current, { spots: all, high } = stack(kinds);
    // Khối chỉ bắt đầu rơi khi máy đã đứng vào chỗ và người xem đã thấy máy.
    if (!stand.ready) pieces.clear();
    const spots = stand.ready ? all : [];
    let busy = stale || turned !== stand.yaw;
    stale = false;
    turned = stand.yaw;

    const fits = unitOf(high, width, height), top = height / Math.max(unit || fits, 1);
    if (!unit || calm || !stand.ready) unit = fits;
    else if (Math.abs(fits - unit) > 0.05) {
      unit += (fits - unit) * (1 - Math.exp(-dt * 6));
      busy = true;
    }

    const keep = new Set(spots.map(({ key }) => key));
    spots.forEach(({ key, kind, x, y }, index) => {
      let piece = pieces.get(key);
      if (!piece || piece.leaving) {
        piece = { key, kind, x, y: calm ? y : Math.max(top, high) + 0.6 + index * 0.7, fall: 0, age: 0, leaving: 0 };
        pieces.set(key, piece);
        busy = true;
      }
      piece.age += dt;
      if (Math.abs(piece.x - x) > 0.001) {
        piece.x += (x - piece.x) * (calm ? 1 : 1 - Math.exp(-dt * 11));
        busy = true;
      } else piece.x = x;
      if (piece.y < y - 0.001) {
        piece.y += (y - piece.y) * (calm ? 1 : 1 - Math.exp(-dt * 14));
        piece.fall = 0;
        busy = true;
      } else if (piece.y > y || piece.fall) {
        piece.fall += GRAVITY * dt;
        piece.y -= piece.fall * dt;
        busy = true;
        if (piece.y <= y) {
          piece.y = y;
          piece.fall = piece.fall > 2.4 ? -piece.fall * 0.2 : 0;
        }
      }
      if (piece.age < 1.6) busy = true;
    });
    for (const piece of pieces.values()) if (!keep.has(piece.key)) {
      piece.leaving += dt * 2.4;
      busy = true;
      if (piece.leaving >= 1 || calm) pieces.delete(piece.key);
    }

    // Đang cuộn tới thì số chạy theo tay cuộn; khách đổi lựa chọn thì số chạy dần sang tổng mới.
    const goal = amount * stand.count;
    if (shown !== goal) {
      shown = calm || stand.count < 1 || Math.abs(goal - shown) < 2000 ? goal : shown + (goal - shown) * (1 - Math.exp(-dt * 7));
      busy = true;
    }
    if (tell(blocks, stand.read(amount ? shown / amount : 1))) busy = true;
    if (!busy) return false;

    time += dt;
    // Khối đi qua mép trên của khung vẽ thì mờ dần cho khỏi thấy bị cắt ngang.
    const list: Block[] = [{ kind: "meter", at: [0, 0.5, 0] }], roof = (height - FOOT) / unit;
    for (const { kind, x, y, age, leaving } of pieces.values()) {
      const rise = leaving * leaving;
      list.push({
        kind,
        at: [x, y + rise * 2.2, rise * 0.8],
        turn: leaving ? spin([0.3, 1, 0.2], rise * 2.2) : spin([0.2, 1, 0.1], calm ? 0 : Math.max(0, 0.5 - age) * 1.7),
        on: calm ? 1 : smooth(clamp01((age - 0.75) * 2.6)),
        fade: (1 - rise) * clamp01(roof + 0.5 - y - rise * 2.2),
      });
    }
    blocks.draw(canvas, width, height, sharpness(width, height), { ...aim(width, height, unit, width / 2, height - FOOT, PITCH, stand.yaw, lens(height, unit)), blocks: list, time });
    return true;
  });
  sceneRef.current = scene;
  const sized = new ResizeObserver(() => requestAnimationFrame(() => {
    fit();
    scene.wake();
  }));
  stand.said = "";
  fit();
  sized.observe(canvas);
  scene.wake();
  return () => {
    sized.disconnect();
    scene.stop();
    sceneRef.current = null;
  };
}
