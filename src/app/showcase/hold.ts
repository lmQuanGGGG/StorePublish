import { useState, type PointerEvent } from "react";

/**
 * Mở hoặc nhả một phim. Địa chỉ phim nằm ở `data-src`; thẻ <video> chỉ có `src` trong lúc được mở.
 *
 * Vì sao phải nhả: phim mở dở thì trình duyệt đọc trước vài MB rồi tạm ngưng, nhưng phần đang về (khoảng 6 MB) vẫn chiếm chỗ
 * trên đường truyền chung với máy chủ (HTTP/2, Chrome cho cả đường 15 MB). Hai phim nằm chờ là đầy: mọi ảnh và phim gọi sau đó
 * đứng im, có lúc tới 17 giây, cho tới khi một phim được thả ra. Nên mỗi khu chỉ mở phim đang xem, qua phim khác thì nhả,
 * quay lại thì xem tiếp từ giây đang dở.
 */
export function holdFilm(video: HTMLVideoElement, open: boolean) {
  if (open === video.hasAttribute("src")) return;
  const { src = "", at } = video.dataset;
  if (open) {
    video.src = src;
    if (at) video.currentTime = Number(at);
    return;
  }
  if (video.currentTime && !video.ended) video.dataset.at = String(video.currentTime);
  else delete video.dataset.at;
  delete video.dataset.ready;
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
