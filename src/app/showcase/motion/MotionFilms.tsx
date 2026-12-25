"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ArrowUpRight, Pause, Play, Volume2, VolumeX } from "lucide-react";
import { keepSharp, picture } from "../../gl/kit";
import { BAR, onApproach, runScene, type Scene } from "../../lower/scene";
import { clamp01, seg } from "../../stage/timeline";
import { motionClips, type MotionClip } from "./clips";
import { createCubes, type Cubes } from "./cubes";
import { fly, JOINED, SETTLED, type Spot } from "./flight";
import "./motion.css";

const FLAT = "(prefers-reduced-motion: reduce), (max-height: 540px)";
const TALL = "(max-width: 760px)";
/** Giây hình 3D tan hết vào video thật, dài hơn .motion-canvas trong motion.css một chút. */
const MELT = 0.36;
const fileOf = (clip: MotionClip, tall: boolean, english: boolean) =>
  `/films/motion/${tall ? clip.file : clip.wide ?? clip.file}${english && clip.english ? "-en" : ""}`;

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

// Khu video motion graphic: phim hiện ra trên một khối 3D dày, cuộn thì khối bung thành nhiều khối nhỏ rồi ráp lại thành ba màn hình (flight.ts, cubes.ts).
// Thẻ <video> luôn nằm sẵn trên trang: hình 3D lấy khung hình từ chính các thẻ ấy, tới cuối đường thì ẩn hình vẽ và hiện thẻ thật
// đúng chỗ, nên bật tiếng, tạm dừng đều là video bình thường.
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
    if (rootRef.current) return onApproach(rootRef.current, "120% 0px", () => setNear(true));
  }, []);

  useEffect(() => {
    const root = rootRef.current, view = root?.querySelector<HTMLElement>(".motion-view"), list = root?.querySelector<HTMLElement>(".motion-list"), canvas = root?.querySelector("canvas");
    if (!root || !view || !list || !canvas || !near) return;
    const videos = Array.from(root.querySelectorAll("video")), screens = Array.from(root.querySelectorAll<HTMLElement>(".motion-screen"));
    const play = (video: HTMLVideoElement, on: boolean) => {
      const run = on && !pausedRef.current.has(video.dataset.id ?? "");
      if (run && video.paused) void video.play().catch(() => undefined);
      else if (!run && !video.paused) video.pause();
    };
    /** Màn hình nào lọt quá nửa vào khung thì chạy, khuất thì nghỉ. */
    const playSeen = () => {
      const { left, right, top, bottom } = view.getBoundingClientRect(), on = bottom > 0 && top < window.innerHeight;
      videos.forEach((video, index) => {
        const box = screens[index].getBoundingClientRect(), middle = box.left + box.width / 2;
        play(video, on && middle > left && middle < right && box.bottom > 0 && box.top < window.innerHeight);
      });
    };

    let stage: Cubes | null = null, gone = false, scene: Scene | null = null;
    const seen = new IntersectionObserver(() => stage || playSeen(), { threshold: [0, 0.3, 0.6] });
    screens.forEach((screen) => seen.observe(screen));
    const slide = () => (!stage || "settled" in root.dataset) && playSeen();
    list.addEventListener("scroll", slide, { passive: true });
    if (!calm) stage = createCubes(canvas, motionClips.length, () => {
      stage = null;
      scene?.stop();
      root.removeAttribute("data-live");
      playSeen();
    });
    root.toggleAttribute("data-live", Boolean(stage));

    if (stage) {
      const drawn = stage, head = root.querySelector<HTMLElement>(".motion-head")!, sharp = keepSharp(drawn.resize), aim = { x: 0, y: 0 }, sway = { x: 0, y: 0 };
      let width = 0, height = 0, room = 1, spots: Spot[] = [], shown = "";
      const fit = () => {
        const frame = canvas.getBoundingClientRect(), slid = list.scrollLeft;
        width = canvas.clientWidth;
        height = canvas.clientHeight;
        // Điện thoại: tiêu đề trôi qua trước rồi hàng màn hình mới dính lại; máy tính: dính cả khung.
        room = Math.max(1, tall ? view.clientHeight - head.offsetTop - head.offsetHeight - height : root.offsetHeight - height);
        spots = screens.map((screen) => {
          const box = screen.getBoundingClientRect();
          return { x: box.left + slid + box.width / 2 - frame.left - width / 2, y: height / 2 - (box.top + box.height / 2 - frame.top), width: box.width, height: box.height };
        });
        sharp.fit(width, height);
        shown = "";
      };

      // Khung hình mới của video: trình duyệt nào báo được thì chỉ nạp khi có khung mới.
      const fresh = videos.map(() => false), told = typeof videos[0]?.requestVideoFrameCallback === "function";
      videos.forEach((video, index) => {
        const next = () => {
          if (gone) return;
          fresh[index] = true;
          video.requestVideoFrameCallback(next);
        };
        if (told) video.requestVideoFrameCallback(next);
        const { from } = motionClips[index], jump = () => from && !video.currentTime && (video.currentTime = from);
        if (video.readyState) jump();
        else video.addEventListener("loadedmetadata", jump, { once: true });
        // Ảnh chờ, để khối có hình ngay cả khi video chưa kịp tải.
        void picture(video.poster).then((still) => {
          if (gone || drawn.has(index)) return;
          drawn.show(index, still);
          shown = "";
          scene?.wake();
        }).catch(() => undefined);
      });

      // Lúc tan vào video thật, hình vẽ vẫn phải chạy theo video thêm chừng ấy giây: đứng lại là hai hình lệch nhau, nhìn ra bóng đôi.
      let melt = 0;
      const steps = runScene(root, (dt) => {
        const top = tall ? head.getBoundingClientRect().bottom : root.getBoundingClientRect().top, p = (BAR - top) / room, settled = p >= SETTLED;
        const on = p > -height / room && p < 1 + height / room;
        root.toggleAttribute("data-settled", settled);
        list.style.setProperty("--notes", seg(p, [SETTLED - 0.05, SETTLED + 0.05]).toFixed(3));
        melt = settled ? Math.max(0, melt - dt) : MELT;
        if (settled) playSeen();
        else if (list.scrollLeft) list.scrollLeft = 0;
        if (settled && !melt) return false;
        videos.forEach((video, index) => {
          if (!settled) play(video, on && (index === 0 || p > JOINED));
          const news = told ? fresh[index] : !video.paused;
          if (!news || video.readyState < 2) return;
          fresh[index] = false;
          drawn.show(index, video);
          shown = "";
        });
        const ease = 1 - Math.exp(-dt * 6);
        sway.x += (aim.x - sway.x) * ease;
        sway.y += (aim.y - sway.y) * ease;
        const state = `${p.toFixed(4)} ${sway.x.toFixed(3)} ${sway.y.toFixed(3)}`;
        if (state !== shown && on) {
          sharp.beat(dt);
          const { cubes, tilt, floor } = fly(p, width, height, spots, tall, [sway.x, sway.y]);
          drawn.draw(cubes, tilt, floor);
          shown = state;
        }
        return on;
      });
      scene = steps;
      const sized = new ResizeObserver(() => requestAnimationFrame(() => {
        if (gone) return;
        fit();
        steps.wake();
      }));
      sized.observe(view);
      sized.observe(list);
      const point = (event: PointerEvent) => {
        aim.x = clamp01(event.clientX / window.innerWidth) - 0.5;
        aim.y = clamp01(event.clientY / window.innerHeight) - 0.5;
        steps.wake();
      };
      const mouse = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
      if (mouse) window.addEventListener("pointermove", point, { passive: true });
      return () => {
        gone = true;
        seen.disconnect();
        list.removeEventListener("scroll", slide);
        steps.stop();
        sized.disconnect();
        window.removeEventListener("pointermove", point);
        stage?.dispose();
        root.removeAttribute("data-settled");
        list.removeAttribute("style");
      };
    }
    return () => {
      seen.disconnect();
      list.removeEventListener("scroll", slide);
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

        <div className="motion-stage">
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
          {/* Bộ vẽ đóng rồi thì khung canvas ấy không vẽ lại được nữa, nên đổi khổ màn hình là thay canvas mới. */}
          <canvas key={`${tall} ${calm}`} className="motion-canvas" aria-hidden="true" />
        </div>
      </div>
    </section>
  );
}
