import { useState, type PointerEvent } from "react";

/**
 * Các bản của cùng một phim: `light` là bản 720 nhẹ, máy nào cũng phát được; `fine` là các bản 1080, xếp theo thứ tự muốn dùng.
 * `type` là kiểu nén để hỏi trình duyệt có phát nổi không, bỏ trống nghĩa là H.264, khỏi cần hỏi.
 */
export type Cuts = { light: string; fine: readonly { src: string; type?: string }[] };

/** Bản nét đứng hình quá lâu chừng này (mili giây) thì đổi sang bản nhẹ. */
const PATIENCE = 2500;

// Nhớ chung cho cả trang: mạng đã một lần không kham nổi bản nét, và máy này phát từng kiểu nén ra sao (2: có phần cứng, 1: đủ mượt, 0: đừng).
let tight = false;
const skills = new Map<string, number>();
const watching = new WeakMap<HTMLVideoElement, AbortController>();

/** Hỏi trước xem máy phát các kiểu nén này ra sao, để lúc mở phim chọn được ngay bản chạy nhẹ máy nhất. */
export function learn(cuts: Cuts) {
  for (const { type } of cuts.fine) {
    if (!type || skills.has(type)) continue;
    const ask = navigator.mediaCapabilities?.decodingInfo({ type: "file", video: { contentType: type, width: 1920, height: 1080, bitrate: 6e6, framerate: 30 } });
    void ask?.then(({ supported, smooth, powerEfficient }) => skills.set(type, supported && smooth ? (powerEfficient ? 2 : 1) : 0)).catch(() => undefined);
  }
}

/** Màn hình lớn và mạng không phải dè sẻn thì xem bản nét; điện thoại thì bản nhẹ đã đủ điểm ảnh. */
function choose(video: HTMLVideoElement, { light, fine }: Cuts) {
  const link = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  if (tight || window.innerWidth <= 760 || link?.saveData || (link?.effectiveType ?? "4g") !== "4g") return { src: light };
  const skill = (type?: string) => (type ? (skills.get(type) ?? (video.canPlayType(type) === "probably" ? 1 : 0)) : 1);
  return [...fine].sort((a, b) => skill(b.type) - skill(a.type)).find(({ type }) => skill(type)) ?? { src: light };
}

/** Đang mở bản nét mà đứng hình quá lâu hoặc máy không giải mã nổi: đổi sang bản nhẹ, phát tiếp đúng giây đang xem. */
function watch(video: HTMLVideoElement, light: string, type?: string) {
  const ear = new AbortController(), heard = { signal: ear.signal };
  // Phim lỗi thì trình duyệt tự dừng nó trước khi báo, nên phải nhớ riêng là đang muốn phát hay không, đừng hỏi `video.paused` lúc ấy.
  let late = 0, going = !video.paused;
  const soften = () => {
    const at = video.currentTime;
    ear.abort();
    delete video.dataset.fine;
    video.src = light;
    if (at) video.currentTime = at;
    if (going) void video.play().catch(() => undefined);
  };
  video.dataset.fine = "";
  video.addEventListener("waiting", () => {
    window.clearTimeout(late);
    late = window.setTimeout(() => {
      tight = true;
      soften();
    }, PATIENCE);
  }, heard);
  video.addEventListener("play", () => {
    going = true;
  }, heard);
  video.addEventListener("playing", () => window.clearTimeout(late), heard);
  video.addEventListener("pause", () => {
    going = false;
    window.clearTimeout(late);
  }, heard);
  video.addEventListener("error", () => {
    if (type) skills.set(type, 0);
    soften();
  }, heard);
  ear.signal.addEventListener("abort", () => window.clearTimeout(late));
  watching.set(video, ear);
}

/**
 * Mở hoặc nhả một phim. Thẻ <video> chỉ có `src` trong lúc được mở; `data-fine` có mặt khi đang mở bản nét, lúc ấy phim lỗi thì
 * ở đây tự đổi sang bản nhẹ nên nơi dùng chưa phải báo gì.
 *
 * Vì sao phải nhả: phim mở dở thì trình duyệt đọc trước vài MB rồi tạm ngưng, nhưng phần đang về (khoảng 6 MB) vẫn chiếm chỗ
 * trên đường truyền chung với máy chủ (HTTP/2, Chrome cho cả đường 15 MB). Hai phim nằm chờ là đầy: mọi ảnh và phim gọi sau đó
 * đứng im, có lúc tới 17 giây, cho tới khi một phim được thả ra. Nên mỗi khu chỉ mở phim đang xem, qua phim khác thì nhả,
 * quay lại thì xem tiếp từ giây đang dở.
 */
export function holdFilm(video: HTMLVideoElement, open: boolean, cuts: Cuts) {
  if (open === video.hasAttribute("src")) return;
  if (open) {
    const { src, type }: { src: string; type?: string } = choose(video, cuts), { at } = video.dataset;
    if (src !== cuts.light) watch(video, cuts.light, type);
    video.src = src;
    if (at) video.currentTime = Number(at);
    return;
  }
  watching.get(video)?.abort();
  if (video.currentTime && !video.ended) video.dataset.at = String(video.currentTime);
  else delete video.dataset.at;
  delete video.dataset.ready;
  delete video.dataset.fine;
  video.removeAttribute("src");
  video.load();
}

/**
 * Người xem có đang động vào phim này không: rê chuột trên phim, chạm, hoặc tới bằng bàn phím. Thanh điều khiển của trình duyệt chỉ hiện lúc đó.
 * Trang cuộn làm phim trôi vào dưới con trỏ, hay vuốt ngang qua phim thì không tính, nên phim vừa dừng lại không bị thanh điều khiển che.
 */
export function useTouched(film: string) {
  const [touched, setTouched] = useState("");
  const touch = () => setTouched(film);
  const hands = {
    onPointerMove: (event: PointerEvent) => event.pointerType === "mouse" && touch(),
    onPointerLeave: (event: PointerEvent) => event.pointerType === "mouse" && setTouched(""),
    onClick: touch,
    onFocus: touch,
  };
  return [touched === film, hands] as const;
}
