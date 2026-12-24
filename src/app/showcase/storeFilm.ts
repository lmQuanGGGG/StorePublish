// Đoạn mở đầu khu ứng dụng: chiếc điện thoại dựng bằng Blender, xuất sẵn thành một dãy ảnh (public/store).
// Cuộn tới đâu chiếu tới đó. Ảnh tải thưa trước, dày sau nên cuộn nhanh vẫn có hình;
// chỉ giữ vài ảnh đã giải nén quanh chỗ đang xem cho nhẹ máy.

/** Đoạn phim dài 72 khung, thời điểm tính từ 0 tới đây. */
export const FILM_END = 71;
/** Khoảng cả 16 icon đã bay ra hết và đang lơ lửng quanh điện thoại; sau đó chúng trôi đi và tan dần. */
export const FILM_FLOATING = [49, 51] as const;

const every = (step: number, from: number, to: number) => Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => from + i * step);
// Thời điểm của từng ảnh. Lúc điện thoại quay, app bay ra rồi trôi đi thì hình đổi nhanh nên ảnh dày; mấy đoạn gần như đứng yên thì thưa.
const TIMES = {
  lg: [...every(2, 0, 8), ...every(0.5, 8.5, 47.5), ...every(1, 48, 51), ...every(0.5, 51.5, 67.5), ...every(2, 68, 70)],
  sm: [...every(2, 0, 8), ...every(1, 9, 67), ...every(2, 68, 70)],
};
const KEEP = 6;
// Trình duyệt được phép giữ các ảnh này cả năm (next.config.ts), nên thay ảnh thì phải để vào thư mục số mới.
const FOLDER = "/store/v2";

export type StoreFilm = {
  /** Bắt đầu tải ảnh; gọi nhiều lần cũng chỉ tải một lần. */
  load: () => void;
  /** Chiếu tới thời điểm `time` của đoạn phim (0..FILM_END). */
  show: (time: number) => void;
  resize: () => void;
  dispose: () => void;
};

/** Máy yếu, mạng chậm hoặc đang tiết kiệm dữ liệu: dùng bộ ảnh nhỏ như trên điện thoại. */
export function prefersSmallFilm() {
  const { connection, deviceMemory } = navigator as Navigator & {
    connection?: { saveData?: boolean; effectiveType?: string };
    deviceMemory?: number;
  };
  return Boolean(connection?.saveData) || /2g|3g/.test(connection?.effectiveType ?? "") || (deviceMemory ?? 8) < 4;
}

type Options = {
  canvas: HTMLCanvasElement;
  /** Bộ ảnh lớn cho máy tính hay bộ nhỏ, ít ảnh hơn cho điện thoại. */
  size: keyof typeof TIMES;
  onFirst: () => void;
  /** Không chiếu được tấm nào: mất mạng hoặc trình duyệt cũ không đọc được ảnh AVIF. */
  onFail: () => void;
};

export function createStoreFilm({ canvas, size, onFirst, onFail }: Options): StoreFilm {
  const context = canvas.getContext("2d");
  const times = TIMES[size];
  const total = times.length;
  const files: (Blob | undefined)[] = [];
  const ready = new Map<number, ImageBitmap>();
  const busy = new Set<number>();
  const abort = new AbortController();
  let side = 0, want = 0, shown = -1, started = false, gone = false;

  const giveUp = () => {
    if (!gone && shown === -1) onFail();
  };

  const paint = () => {
    let best = -1;
    for (const i of ready.keys()) if (best < 0 || Math.abs(i - want) < Math.abs(best - want)) best = i;
    const picture = ready.get(best);
    if (!context || !picture || best === shown) return;
    context.drawImage(picture, 0, 0, side, side);
    if (shown === -1) onFirst();
    shown = best;
  };

  const decode = async (i: number) => {
    const file = files[i];
    if (!file || ready.has(i) || busy.has(i)) return;
    busy.add(i);
    const width = side;
    try {
      // Trình duyệt cũ không nhận phần thu nhỏ thì giải nén nguyên cỡ, lúc vẽ sẽ tự co lại.
      const picture = await createImageBitmap(file, { resizeWidth: width, resizeHeight: width, resizeQuality: "medium" }).catch(() => createImageBitmap(file));
      if (gone || width !== side || Math.abs(i - want) > KEEP + 2) picture.close();
      else ready.set(i, picture);
    } catch {
      files[i] = undefined; // Ảnh hỏng thì bỏ qua, ảnh kế bên sẽ thế chỗ.
      giveUp();
    }
    busy.delete(i);
    if (gone) return;
    if (width !== side) void decode(i); // Cửa sổ vừa đổi cỡ giữa chừng.
    paint();
  };

  const gather = () => {
    for (const [i, picture] of ready) {
      if (Math.abs(i - want) <= KEEP + 2 || i === shown) continue;
      picture.close();
      ready.delete(i);
    }
    for (let away = 0; away <= KEEP; away++) {
      void decode(want + away);
      if (away) void decode(want - away);
    }
  };

  const load = async () => {
    if (started || gone) return;
    started = true;
    const queue: number[] = [];
    for (const stride of [8, 4, 2, 1]) for (let i = 0; i < total; i += stride) if (!queue.includes(i)) queue.push(i);
    const worker = async () => {
      for (let i = queue.shift(); i !== undefined && !gone; i = queue.shift()) {
        try {
          const response = await fetch(`${FOLDER}/${size}/${String(Math.round(times[i] * 10)).padStart(3, "0")}.avif`, { signal: abort.signal });
          if (!response.ok) continue;
          files[i] = await response.blob();
          if (Math.abs(i - want) <= KEEP) void decode(i);
        } catch {
          // Mất mạng giữa chừng: những ảnh đã có vẫn chiếu được.
        }
      }
    };
    await Promise.all(Array.from({ length: 6 }, worker));
    if (!files.some(Boolean)) giveUp();
  };

  const resize = () => {
    const next = Math.min(1200, Math.max(1, Math.round(canvas.clientWidth * Math.min(window.devicePixelRatio || 1, 2))));
    if (next === side) return;
    side = canvas.width = canvas.height = next;
    const current = ready.get(shown);
    if (current) context?.drawImage(current, 0, 0, side, side); // Giữ hình cũ trong lúc giải nén lại theo cỡ mới.
    for (const picture of ready.values()) picture.close();
    ready.clear();
    if (shown >= 0) shown = -2; // Lần vẽ tới thay ngay ảnh tạm này.
    gather();
  };

  resize();
  return {
    load: () => void load(),
    show: (time) => {
      let next = want;
      while (next < total - 1 && times[next + 1] + times[next] <= time * 2) next++;
      while (next > 0 && times[next - 1] + times[next] > time * 2) next--;
      if (next === want) return;
      want = next;
      gather();
      paint();
    },
    resize,
    dispose: () => {
      gone = true;
      abort.abort();
      for (const picture of ready.values()) picture.close();
      ready.clear();
    },
  };
}
