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

/** Thanh menu cao 48px luôn nằm trên cùng, khung nhìn của các cảnh dính ngay dưới nó. */
export const BAR = 48;
