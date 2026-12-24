import Image from "next/image";

type ServiceTilesProps = {
  tiles: { id: string; label: string; block: string }[];
  active: string;
  onPick: (id: string) => void;
};

/** Kệ khối để chọn nhóm dịch vụ; khối nào đang mở thì nhô lên và sáng đèn. */
export default function ServiceTiles({ tiles, active, onPick }: ServiceTilesProps) {
  return (
    <div className="tiles">
      {tiles.map(({ id, label, block }) => (
        <button key={id} type="button" aria-pressed={active === id} onClick={() => onPick(id)}>
          <Image src={`/blocks/${block}.webp`} alt="" width={240} height={240} sizes="110px" />
          <span>{label}</span>
        </button>
      ))}
    </div>
  );
}
