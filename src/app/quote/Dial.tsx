import type { CSSProperties } from "react";

const TICKS = Array.from({ length: 41 }, (_, index) => index);
const SWEEP = 270;

/** Núm vặn hệ số giá: chỉ để nhìn, kéo thanh trượt bên cạnh thì núm xoay theo. */
export default function Dial({ value, min, max }: { value: number; min: number; max: number }) {
  const at = (value - min) / (max - min);
  return (
    <div className="dial" style={{ "--turn": `${-SWEEP / 2 + SWEEP * at}deg` } as CSSProperties} aria-hidden="true">
      <svg viewBox="-100 -100 200 200">
        {TICKS.map((index) => (
          <line key={index} y1={-94} y2={index % 10 ? -86 : -80} data-on={index / 40 <= at + 0.001 || undefined} transform={`rotate(${-SWEEP / 2 + (SWEEP * index) / 40})`} />
        ))}
      </svg>
      <i />
    </div>
  );
}
