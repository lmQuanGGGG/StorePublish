"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import Image from "next/image";
import { Play, VolumeX } from "lucide-react";
import { sharpness } from "../../gl/kit";
import { BAR, runScene } from "../../lower/scene";
import { seg, smooth } from "../../stage/timeline";
import type { NewFilm } from "../data";
import { holdFilm } from "../hold";
import { writeLetters } from "./letters";
import { direct, HOLDS, layout, LONG, onScreen, PACE, REEL, STOPS } from "./reel";
import { createRelief } from "./relief";
import "./newfilms.css";

type Language = "vi" | "en";

/** Có hiệu ứng khi người xem không tắt chuyển động và màn hình đủ cao; điều kiện này viết lại y hệt trong newfilms.css. */
const STAGED = "(prefers-reduced-motion: no-preference) and (min-height: 541px)";
const FOLDER = "/films/new/";
const localize = (value: string, language: Language) => value.split("|||")[language === "vi" ? 0 : 1] ?? value.split("|||")[0];

// Khu Phim mới: khung hình cắt từ chính hai bộ phim được dựng lại thành không gian ba chiều (relief.ts vẽ, reel.ts là kịch bản),
// cuộn tới đâu máy quay bay tới đó. Cuối mỗi đoạn, cảnh dừng đúng khung mở đầu của phim và phim thật chiếu tiếp ngay từ khung ấy.
export default function NewFilms({ films, language }: { films: NewFilm[]; language: Language }) {
  const rootRef = useRef<HTMLElement>(null);
  const reliefRef = useRef<ReturnType<typeof createRelief>>(null);
  const [near, setNear] = useState(false);
  /** Phim đang nằm trên màn chiếu, và phim sắp tới lượt nên cần mở sẵn. Mỗi lúc chỉ mở một phim (xem hold.ts). */
  const [shown, setShown] = useState(-1);
  const [wanted, setWanted] = useState(-1);
  const t = (vi: string, en: string) => (language === "vi" ? vi : en);
  const showing = HOLDS.map(({ code }) => films.find((film) => film.code === code)!);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const seen = new IntersectionObserver(([entry]) => entry.isIntersecting && setNear(true), { rootMargin: "200% 0px" });
    seen.observe(root);
    return () => seen.disconnect();
  }, []);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || !near) return;
    const staged = window.matchMedia(STAGED);
    // Mất bộ vẽ rồi thì ở lại bản đứng yên: canvas ấy không vẽ lại được nữa.
    let stop: (() => void) | null = null, lost = false;
    const plain = () => {
      root.dataset.mode = "plain";
      setWanted(-1);
      const screens = Array.from(root.querySelectorAll(".fresh-screen"));
      const seen = new IntersectionObserver((entries) => entries.forEach((entry) => {
        const index = screens.indexOf(entry.target);
        setShown((current) => (entry.isIntersecting ? index : current === index ? -1 : current));
      }), { threshold: 0.6 });
      screens.forEach((screen) => seen.observe(screen));
      stop = () => seen.disconnect();
    };
    const begin = () => {
      stop?.();
      stop = null;
      if (!staged.matches || lost) return plain();
      root.dataset.mode = "live";
      reliefRef.current ??= createRelief(root.querySelector("canvas")!, window.innerWidth <= 760, () => {
        lost = true;
        stop?.();
        plain();
      });
      if (!reliefRef.current) return plain();
      stop = run(root, reliefRef.current, setShown, setWanted);
    };
    begin();
    staged.addEventListener("change", begin);
    return () => {
      staged.removeEventListener("change", begin);
      stop?.();
    };
  }, [near]);

  // Chữ đứng trong cảnh: viết sẵn lên ảnh bằng đúng phông của trang, đổi theo ngôn ngữ.
  const heading = t("Phim mới", "New films");
  useEffect(() => {
    const root = rootRef.current;
    if (!root || !near) return;
    let gone = false;
    const words = { new: heading, "the-ninth": "The Ninth", bell: "Bell", whole: "The Ninth Bell" };
    const family = getComputedStyle(root).fontFamily;
    void document.fonts.load(`800 100px ${family}`, Object.values(words).join("")).catch(() => undefined).then(() => {
      if (gone) return;
      for (const [name, text] of Object.entries(words)) {
        const alphabet = writeLetters(text, family, window.innerWidth <= 760);
        if (alphabet) reliefRef.current?.say(name, alphabet);
      }
    });
    return () => {
      gone = true;
    };
  }, [heading, near]);

  const goTo = (index: number) => {
    const root = rootRef.current, view = root?.querySelector<HTMLElement>(".fresh-view");
    if (!root || !view || index < 0) return;
    const screen = root.querySelectorAll<HTMLElement>(".fresh-screen")[index];
    const top = root.dataset.mode === "plain"
      ? screen.getBoundingClientRect().top + window.scrollY - BAR - 20
      : root.getBoundingClientRect().top + window.scrollY - BAR + ((STOPS[index] * PACE) / 100) * (view.offsetHeight + BAR);
    if (window.portfolioLenis) window.portfolioLenis.scrollTo(top, { duration: 1.8 });
    else window.scrollTo({ top });
  };

  return (
    <section ref={rootRef} className="fresh" data-mode="live" aria-labelledby="fresh-title" style={{ "--long": LONG * PACE } as CSSProperties}>
      <div className="fresh-stage">
        <div className="fresh-view">
          <h3 id="fresh-title" className="films-title">{heading}</h3>
          <canvas className="fresh-canvas" aria-hidden="true" />
          {showing.map((film, index) => (
            <Screen key={film.code} film={film} on={shown === index} open={shown === index || wanted === index} language={language} />
          ))}
          <div className="fresh-rail" role="group" aria-label={t("Chọn phim", "Choose a film")}>
            {showing.map((film, index) => (
              <button key={film.code} type="button" onClick={() => goTo(index)}>{localize(film.title, language)}</button>
            ))}
          </div>
        </div>
      </div>

      <ul className="fresh-posters">
        {films.map((film) => {
          const title = localize(film.title, language), index = showing.indexOf(film);
          const card = (
            <>
              <span className="fresh-poster">
                <Image src={`${FOLDER}${film.poster}.webp`} alt={t(`Poster ${title}`, `${title} poster`)} width={1080} height={1620} sizes="(max-width: 760px) 70vw, 32vw" />
                {index >= 0 && <span className="fresh-watch"><Play size={13} fill="currentColor" aria-hidden="true" /> {t("Xem phim", "Watch")}</span>}
              </span>
              <span className="fresh-text">
                <strong>{title}</strong>
                {film.line && <span>{localize(film.line, language)}</span>}
                <small>{localize(film.note, language)}</small>
              </span>
            </>
          );
          return (
            <li key={film.code}>
              {index >= 0
                ? <button type="button" className="fresh-card" data-tilt="7" onClick={() => goTo(index)}>{card}</button>
                : <div className="fresh-card" data-tilt="7">{card}</div>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Một màn chiếu: tự phát (tắt tiếng) khi phim nằm trước mặt, cuộn đi thì dừng, người xem bấm dừng thì thôi không tự phát lại. */
function Screen({ film, on, open, language }: { film: NewFilm; on: boolean; open: boolean; language: Language }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  /** Thanh điều khiển của trình duyệt chỉ hiện khi người xem rê chuột, chạm hoặc dừng phim. */
  const [held, setHeld] = useState(false);
  const pausedByUser = useRef(false), onRef = useRef(on);
  const t = (vi: string, en: string) => (language === "vi" ? vi : en), title = localize(film.title, language);

  useEffect(() => {
    const video = videoRef.current;
    onRef.current = on;
    if (!video) return;
    if (!on) {
      pausedByUser.current = false;
      if (!video.paused) video.pause();
    }
    holdFilm(video, open);
    if (on && !pausedByUser.current) void video.play().catch(() => setPlaying(false));
  }, [on, open]);

  return (
    <figure className="fresh-screen">
      <div onPointerEnter={() => setHeld(true)} onPointerLeave={(event) => event.pointerType === "mouse" && setHeld(false)} onFocus={() => setHeld(true)}>
        <video
          ref={videoRef}
          data-src={`${FOLDER}${film.film}.mp4`}
          poster={`${FOLDER}${film.film}.webp`}
          preload="auto"
          width={1280}
          height={720}
          playsInline
          muted={muted}
          controls={held || !playing}
          aria-label={title}
          onLoadedData={(event) => {
            event.currentTarget.dataset.ready = "";
          }}
          onPlay={() => {
            pausedByUser.current = false;
            setPlaying(true);
          }}
          onPause={(event) => {
            setPlaying(false);
            if (onRef.current && !event.currentTarget.ended) pausedByUser.current = true;
          }}
          onEmptied={() => setPlaying(false)}
          onVolumeChange={(event) => setMuted(event.currentTarget.muted)}
        />
        {playing && muted && (
          <button type="button" className="fresh-loud" onClick={() => setMuted(false)}>
            <VolumeX size={15} aria-hidden="true" /> {t("Bật tiếng", "Unmute")}
          </button>
        )}
      </div>
      <figcaption>
        <strong>{title}</strong>
        <span>{localize(film.note, language)}</span>
      </figcaption>
    </figure>
  );
}

function run(root: HTMLElement, relief: NonNullable<ReturnType<typeof createRelief>>, onShow: (index: number) => void, onWant: (index: number) => void) {
  const view = root.querySelector<HTMLElement>(".fresh-view")!, screens = Array.from(root.querySelectorAll<HTMLElement>(".fresh-screen"));
  const cards = Array.from(root.querySelectorAll<HTMLElement>(".fresh-posters > li")), rail = Array.from(root.querySelectorAll<HTMLElement>(".fresh-rail button"));
  const aim = { x: 0, y: 0 }, sway = { x: 0, y: 0 };
  let width = 0, height = 0, plan = layout(1, 1), time = 0, shown = -1, wanted = -1, chosen = -1, settled = -1;
  const scene = runScene(root, (dt) => {
    if (view.clientWidth !== width || view.clientHeight !== height) {
      width = view.clientWidth;
      height = view.clientHeight;
      plan = layout(width, height);
      relief.resize(width, height, sharpness(width, height, 2, 2.6e6));
      settled = -1;
      const { x, y, w, h } = plan.screen;
      screens.forEach((screen) => Object.assign(screen.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` }));
    }
    cards.forEach((card, index) => {
      const p = seg(card.getBoundingClientRect().top / window.innerHeight, [1.04 - index * 0.05, 0.62 - index * 0.05]);
      card.style.setProperty("--in", smooth(p).toFixed(3));
    });

    const gone = ((BAR - root.getBoundingClientRect().top) / (height + BAR)) * 100, at = gone > 0 ? gone / PACE : gone;
    for (const { shot, from, to } of REEL) {
      if (at > from - 150 && at < to + 60) void relief.load(shot);
      else if (at < from - 230 || at > to + 150) relief.drop(shot);
    }
    // Khung chiếu đã trôi hết khỏi màn hình thì phim dừng và được nhả ra.
    const over = gone > LONG * PACE + 100, next = over ? -1 : at > 560 ? 1 : at > 180 ? 0 : -1;
    if (next !== wanted) onWant((wanted = next));
    const front = over ? -1 : screens.findIndex((screen, index) => {
      const show = onScreen(at, index);
      screen.style.opacity = show.toFixed(3);
      screen.toggleAttribute("data-on", show > 0);
      return show > 0.5;
    });
    if (front !== shown) onShow((shown = front));
    const nearest = at > 474 ? 1 : 0;
    if (nearest !== chosen) {
      chosen = nearest;
      rail.forEach((button, index) => button.setAttribute("aria-pressed", String(index === chosen)));
    }
    view.style.setProperty("--rail", (smooth(seg(at, [40, 90])) * (1 - smooth(seg(gone, [LONG * PACE + 20, LONG * PACE + 70])))).toFixed(3));
    if (at < -104 || gone > LONG * PACE + 104) return false;

    const ease = 1 - Math.exp(-dt * 4);
    sway.x += (aim.x - sway.x) * ease;
    sway.y += (aim.y - sway.y) * ease;
    time += dt;
    const breath: [number, number] = [sway.x + Math.sin(time * 0.5) * 0.18, sway.y + Math.sin(time * 0.37 + 1) * 0.14];
    const moving = direct(at, plan, time, breath);
    if (moving) settled = -1;
    // Phim đang chiếu thì cảnh nằm yên dưới phim: vẽ đúng một lần khung đã khít màn chiếu (cuộn nhanh có thể nhảy qua khúc ấy) rồi nghỉ.
    const resting = at < HOLDS[1].at[0] ? 0 : 1;
    if (!moving && settled === resting) return false;
    const picture = moving ?? direct(HOLDS[resting].at[1] + 3.9, plan, time, [0, 0]);
    if (picture?.views.every(({ shot }) => relief.ready(shot))) {
      relief.draw(picture);
      if (!moving) settled = resting;
    }
    return true;
  });
  const point = (event: PointerEvent) => {
    aim.x = (event.clientX / window.innerWidth - 0.5) * 2;
    aim.y = (0.5 - event.clientY / window.innerHeight) * 2;
  };
  const mouse = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  if (mouse) window.addEventListener("pointermove", point, { passive: true });
  // Cuộn đi xa thì trả lại bộ nhớ hình, quay lại mới nạp.
  const away = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) for (const { shot } of REEL) relief.drop(shot);
  }, { rootMargin: "260% 0px" });
  away.observe(root);
  // Bấm menu nhảy đi xa thì cảnh không kịp vẽ khung cuối, nên việc nhả phim còn được canh riêng ở đây.
  const left = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) return;
    if (wanted >= 0) onWant((wanted = -1));
    if (shown >= 0) onShow((shown = -1));
  }, { rootMargin: "10% 0px" });
  left.observe(view.parentElement!);
  // Mấy cảnh đầu nạp luôn từ lúc còn xa, để cuộn nhanh tới nơi là đã có hình.
  for (const { shot, from } of REEL) if (from < 60) void relief.load(shot);
  return () => {
    scene.stop();
    away.disconnect();
    left.disconnect();
    window.removeEventListener("pointermove", point);
    screens.forEach((screen) => {
      screen.removeAttribute("style");
      screen.removeAttribute("data-on");
    });
    cards.forEach((card) => card.removeAttribute("style"));
    onShow(-1);
    onWant(-1);
  };
}
