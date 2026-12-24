"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ArrowUpRight, Pause, Play, Volume2, VolumeX } from "lucide-react";
import { BAR, runScene } from "../../lower/scene";
import { seg } from "../../stage/timeline";
import { motionClips, type MotionClip } from "./clips";
import "./motion.css";

const FLAT = "(prefers-reduced-motion: reduce), (max-height: 540px)";
const TALL = "(max-width: 760px)";
const fileOf = (clip: MotionClip, tall: boolean, english: boolean) =>
  `/films/motion/${tall ? clip.file : clip.wide ?? clip.file}${english && clip.english ? "-en" : ""}`;
/** Vào nhanh, dừng êm. */
const settle = (t: number) => 1 - (1 - t) ** 3;

const useMedia = (query: string) =>
  useSyncExternalStore(
    (notify) => {
      const media = window.matchMedia(query);
      media.addEventListener("change", notify);
      return () => media.removeEventListener("change", notify);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );

// Khu video motion graphic: màn hình lớn nằm ngửa dựng dần lên khi cuộn tới, hai màn hình dọc nấp sau nó mở ra như hai cánh cửa.
// Tất cả là thẻ <video> thật xoay trong không gian ba chiều của CSS, nên phát, bật tiếng, tạm dừng lúc nào cũng được.
export default function MotionFilms({ language }: { language: "vi" | "en" }) {
  const rootRef = useRef<HTMLElement>(null);
  const [near, setNear] = useState(false);
  const [loud, setLoud] = useState<string | null>(null);
  const [paused, setPaused] = useState<ReadonlySet<string>>(new Set());
  const pausedRef = useRef(paused);
  const calm = useMedia(FLAT), tall = useMedia(TALL);
  const pick = language === "vi" ? 0 : 1;
  const t = (vi: string, en: string) => (language === "vi" ? vi : en);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  // Giữ đúng chiều cao ngay từ đầu, không đợi tới gần, để trang không giật và menu nhảy đúng chỗ.
  useEffect(() => {
    rootRef.current?.toggleAttribute("data-live", !calm);
  }, [calm]);

  // Chỉ gắn video khi khu này sắp tới.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const seen = new IntersectionObserver(([entry]) => entry.isIntersecting && setNear(true), { rootMargin: "120% 0px" });
    seen.observe(root);
    return () => seen.disconnect();
  }, []);

  useEffect(() => {
    const root = rootRef.current, view = root?.querySelector<HTMLElement>(".motion-view"), list = root?.querySelector<HTMLElement>(".motion-list");
    if (!root || !view || !list || !near) return;
    const videos = Array.from(root.querySelectorAll("video")), screens = Array.from(root.querySelectorAll<HTMLElement>(".motion-screen"));
    /** Màn hình nào lọt quá nửa vào khung thì chạy, khuất thì nghỉ. */
    const playSeen = () => {
      const { left, right, top, bottom } = view.getBoundingClientRect(), on = bottom > 0 && top < window.innerHeight;
      videos.forEach((video, index) => {
        const box = screens[index].getBoundingClientRect(), middle = box.left + box.width / 2;
        const run = on && middle > left && middle < right && box.bottom > 0 && box.top < window.innerHeight && !pausedRef.current.has(video.dataset.id ?? "");
        if (run && video.paused) void video.play().catch(() => undefined);
        else if (!run && !video.paused) video.pause();
      });
    };
    const seen = new IntersectionObserver(playSeen, { threshold: [0, 0.3, 0.6] });
    screens.forEach((screen) => seen.observe(screen));
    list.addEventListener("scroll", playSeen, { passive: true });
    const quiet = () => {
      seen.disconnect();
      list.removeEventListener("scroll", playSeen);
    };
    if (calm) return quiet;

    const aim = { x: 0, y: 0 }, sway = { x: 0, y: 0 }, head = root.querySelector<HTMLElement>(".motion-head")!;
    let shown = "";
    const scene = runScene(root, (dt) => {
      // Máy tính tính theo cả khu; điện thoại tính theo hàng màn hình, vì tiêu đề trôi qua trước. 1 là lúc vừa dính lại.
      const high = window.innerHeight, top = tall ? head.getBoundingClientRect().bottom + 30 : root.getBoundingClientRect().top;
      const p = (high - top) / (high - (tall ? parseFloat(getComputedStyle(list).top) || BAR : BAR));
      const lying = 1 - settle(seg(p, [0.3, 1.1])), ease = 1 - Math.exp(-dt * 6);
      sway.x += (aim.x - sway.x) * ease;
      sway.y += (aim.y - sway.y) * ease;
      const moving = Math.abs(aim.x - sway.x) + Math.abs(aim.y - sway.y) > 0.002, state = `${p.toFixed(4)} ${sway.x.toFixed(3)} ${sway.y.toFixed(3)}`;
      if (state === shown) return moving;
      shown = state;
      list.style.transform = `${tall ? "perspective(1500px) " : ""}translate3d(0, ${(lying * 15).toFixed(2)}vh, 0) rotateX(${(lying * 44 - sway.y * 3).toFixed(2)}deg) rotateY(${(sway.x * 5).toFixed(2)}deg) scale(${(1 + lying * 0.12).toFixed(4)})`;
      screens.forEach((screen, index) => {
        if (index === 0) return;
        // Trên màn hình rộng, video thứ hai là cánh trái, thứ ba là cánh phải, bản lề ở mép giáp màn hình lớn.
        const shut = 1 - settle(seg(p, tall ? [0.5, 1.15] : [0.62, 1.42])), side = tall || index === 2 ? 1 : -1;
        screen.style.transform = `${tall ? "perspective(800px) " : ""}rotateY(${(side * shut * (tall ? 62 : 84)).toFixed(2)}deg)`;
        screen.style.setProperty("--dark", (shut * 0.75).toFixed(3));
      });
      list.style.setProperty("--notes", seg(p, tall ? [0.85, 1.05] : [1.12, 1.4]).toFixed(3));
      return true;
    });
    const point = (event: PointerEvent) => {
      aim.x = event.clientX / window.innerWidth - 0.5;
      aim.y = event.clientY / window.innerHeight - 0.5;
      scene.wake();
    };
    const mouse = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    if (mouse) window.addEventListener("pointermove", point, { passive: true });
    return () => {
      quiet();
      scene.stop();
      window.removeEventListener("pointermove", point);
      [list, ...screens].forEach((element) => element.removeAttribute("style"));
    };
  }, [near, calm, tall]);

  const toggle = (id: string) => {
    const video = rootRef.current?.querySelector<HTMLVideoElement>(`video[data-id="${id}"]`);
    if (!video) return;
    const stop = !video.paused;
    setPaused((current) => {
      const next = new Set(current);
      if (stop) next.add(id);
      else next.delete(id);
      return next;
    });
    if (stop) video.pause();
    else void video.play().catch(() => undefined);
  };

  return (
    <section ref={rootRef} className="motion" id="motion" aria-labelledby="motion-title">
      <div className="motion-view">
        <header className="motion-head">
          <h2 id="motion-title">
            {t("Video", "Video")} <em>{t("dựng bằng code", "built in code")}</em>
          </h2>
          <div>
            <p>
              {t(
                "Nhận làm video quảng cáo, bản tin và clip chia sẻ kiến thức bằng motion graphic. Một nội dung, ra cả khổ ngang lẫn khổ dọc.",
                "Motion graphics for ads, news bulletins and explainers. One script, delivered in both landscape and vertical.",
              )}
            </p>
            <a className="motion-cta" href="https://zalo.me/0387412607" target="_blank" rel="noopener noreferrer">
              {t("Nhắn Zalo hỏi giá", "Ask for a quote")} <ArrowUpRight size={15} aria-hidden="true" />
            </a>
          </div>
        </header>

        <ul className="motion-list">
          {motionClips.map((clip) => {
            const file = fileOf(clip, tall, language === "en"), still = paused.has(clip.id), sound = loud === clip.id;
            return (
              <li key={clip.id} className="motion-card" data-wide={clip.wide ? "" : undefined}>
                <div className="motion-screen">
                  <video
                    key={file}
                    data-id={clip.id}
                    src={near ? `${file}.mp4` : undefined}
                    poster={near ? `${file}.webp` : undefined}
                    preload={near ? "auto" : "none"}
                    aria-label={clip.label[pick]}
                    muted={!sound}
                    loop
                    playsInline
                    onClick={() => toggle(clip.id)}
                  />
                </div>
                <div className="motion-note">
                  <strong>{clip.label[pick]}</strong>
                  <div className="motion-keys">
                    <button type="button" onClick={() => toggle(clip.id)} aria-label={still ? t("Phát", "Play") : t("Tạm dừng", "Pause")}>
                      {still ? <Play size={16} fill="currentColor" /> : <Pause size={16} fill="currentColor" />}
                    </button>
                    <button type="button" onClick={() => setLoud(sound ? null : clip.id)} aria-pressed={sound} aria-label={sound ? t("Tắt tiếng", "Mute") : t("Bật tiếng", "Sound on")}>
                      {sound ? <Volume2 size={17} /> : <VolumeX size={17} />} <span>{sound ? t("Tắt tiếng", "Mute") : t("Bật tiếng", "Sound on")}</span>
                    </button>
                  </div>
                  <p>{clip.note[pick]}</p>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
