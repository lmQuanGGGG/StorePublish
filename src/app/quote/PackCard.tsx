import Image from "next/image";
import { Check, X } from "lucide-react";
import type { Pack } from "./packs";

type PackCardProps = {
  pack: Pack;
  /** 0: tiếng Việt, 1: tiếng Anh. */
  pick: 0 | 1;
  select: string;
  onPick: () => void;
};

/** Một gói: chỗ cho cụm khối đứng ở trên, chữ và giá ở dưới. Khối vẽ sống thì ảnh chụp sẵn được ẩn đi (xem quote.css). */
export default function PackCard({ pack, pick, select, onPick }: PackCardProps) {
  return (
    <li className="pack" data-badge={pack.badge ? "" : undefined}>
      <div className="pack-seat">
        <Image src={`/blocks/pack-${pack.id}.webp`} alt="" width={480} height={480} sizes="(max-width: 899px) 40vw, 22vw" />
      </div>
      <div className="pack-text">
        <div className="pack-name">
          <h3>{pack.name[pick]}</h3>
          {pack.badge ? <span className="pack-badge">{pack.badge[pick]}</span> : null}
        </div>
        <p className="pack-sub">{pack.sub[pick]}</p>
        <p className="pack-price">
          <strong>{pack.price[pick]}</strong>
          {pack.was ? <s>{pack.was[pick]}</s> : null}
        </p>
        <PackGets pack={pack} pick={pick} />
        <button type="button" className="pack-pick" onClick={onPick}>
          {select}
        </button>
      </div>
    </li>
  );
}

export function PackGets({ pack, pick }: Pick<PackCardProps, "pack" | "pick">) {
  return (
    <ul className="pack-gets">
      {pack.gets.map((line) => (
        <li key={line[1]}>
          <Check size={17} aria-hidden="true" /> {line[pick]}
        </li>
      ))}
      {pack.lacks?.map((line) => (
        <li key={line[1]} data-lack="">
          <X size={17} aria-hidden="true" /> {line[pick]}
        </li>
      ))}
    </ul>
  );
}
