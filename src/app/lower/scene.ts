// Vòng vẽ dùng chung cho các cảnh chạy theo cuộn ở nửa dưới trang (ServicesStage, Finale).
// Chỉ chạy khi cảnh đang ở trên hoặc sát màn hình; `frame` trả về false thì nghỉ, cuộn tiếp mới vẽ lại.

export type Scene = { wake(): void; stop(): void };

export function runScene(root: HTMLElement, frame: (dt: number, now: number) => boolean): Scene {
  let id = 0, last = 0, near = false;
  const tick = (now: number) => {
    id = 0;
    if (!near) return;
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    if (frame(dt, now / 1000)) id = requestAnimationFrame(tick);
  };
  const wake = () => {
    if (id || !near) return;
    last = performance.now();
    id = requestAnimationFrame(tick);
  };
  const seen = new IntersectionObserver(([entry]) => {
    near = entry.isIntersecting;
    wake();
  }, { rootMargin: "25% 0px" });
  seen.observe(root);
  window.addEventListener("scroll", wake, { passive: true });
  window.addEventListener("resize", wake);
  return {
    wake,
    stop() {
      near = false;
      cancelAnimationFrame(id);
      seen.disconnect();
      window.removeEventListener("scroll", wake);
      window.removeEventListener("resize", wake);
    },
  };
}

/**
 * Gọi `open` một lần khi khu sắp tới. Mở một bộ vẽ WebGL mất 0,1 tới 0,2 giây, trúng lúc đang cuộn thì trang khựng: nên canh sẵn từ xa,
 * tay cuộn nghỉ một nhịp là mở; cuộn một mạch tới cách `close` rồi mà chưa nghỉ thì mở luôn. Trả về hàm thôi canh.
 */
export function onApproach(root: Element, close: string, open: () => void) {
  let timer = 0;
  const wait = () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(finish, 200);
  };
  const rest = () => {
    window.clearTimeout(timer);
    window.removeEventListener("scroll", wait);
  };
  const far = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return rest();
    window.addEventListener("scroll", wait, { passive: true });
    wait();
  }, { rootMargin: "500% 0px" });
  const next = new IntersectionObserver(([entry]) => entry.isIntersecting && finish(), { rootMargin: close });
  const stop = () => {
    rest();
    far.disconnect();
    next.disconnect();
  };
  function finish() {
    stop();
    open();
  }
  far.observe(root);
  next.observe(root);
  return stop;
}

/** Thanh menu cao 48px luôn nằm trên cùng, khung nhìn của các cảnh dính ngay dưới nó. */
export const BAR = 48;
