"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import Image from "next/image";
import { Play, VolumeX } from "lucide-react";
import { keepSharp } from "../../gl/kit";
import { BAR, runScene } from "../../lower/scene";
import { seg, smooth } from "../../stage/timeline";
import type { AiFilm } from "../data";
import { holdFilm, useTouched, type Cuts } from "../hold";
import { CODES, direct, layRoll, LONG, stopAt } from "./roll";
import { createStrip, type Strip } from "./strip";
import "./reel.css";

type Language = "vi" | "en";

/** Có hiệu ứng khi người xem không tắt chuyển động và màn hình đủ cao; điều kiện này viết lại y hệt trong reel.css. */
const STAGED = "(prefers-reduced-motion: no-preference) and (min-height: 541px)";

// Video phim nặng (một tập vượt 100MB, quá giới hạn tệp của GitHub) nên để trên máy chủ riêng, trong thư mục phim mẫu công khai.
// Mỗi tập có hai cỡ: 1080 (khoảng 4 Mbps) cho màn hình lớn, 720 (khoảng 1,6 Mbps) cho điện thoại và mạng yếu; hold.ts chọn và tự đổi khi đứng hình.
// Tệp được trình duyệt giữ 7 ngày, nên khi thay phim thì đặt vào thư mục bản mới (v3, v4...) rồi đổi địa chỉ ở đây.
const FILMS_URL = "https://docs.trieuhymedia.net/phim-mau/v2";
const cutsOf = (code: string, episode: number): Cuts => ({
  light: `${FILMS_URL}/720/${code}/tap-${episode}.mp4`,
  fine: [{ src: `${FILMS_URL}/1080/${code}/tap-${episode}.mp4` }],
});
const posterSrc = (code: string) => `/films/posters/${code}.jpg`;
const videoKey = (code: string, episode: number) => `${code}-${episode}`;
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

// Khu chiếu phim AI: một cuộn phim nhựa khổng lồ chạy qua màn hình theo tay cuộn (strip.ts vẽ, roll.ts tính đường đi).
// Trên cuộn phim là các khung cắt từ phim thật; tới mỗi phim thì cuộn phim dừng, khung chính nằm ngay trước mặt
// và thẻ <video> thật nằm khít lên khung ấy để chiếu luôn.
//
// Mở phim (xem hold.ts, mở nhiều phim cùng lúc là nghẽn đường truyền):
// - Chỉ mở khi khu này còn trong tầm một màn hình, cuộn đi xa thì nhả hết.
// - Mỗi lúc mở tập đang xem, thêm nhiều nhất một tập dự bị: tập vừa được rê chuột hoặc focus tới, hoặc tập kế tiếp khi tập này sắp hết.
export default function FilmReel({ films, language }: { films: AiFilm[]; language: Language }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const videos = useRef(new Map<string, HTMLVideoElement>());
  // Thanh tiến độ dưới phim đang chiếu: cập nhật thẳng biến CSS, không vẽ lại cả khu mỗi lần timeupdate.
  const barRef = useRef<HTMLSpanElement>(null);
  const stripRef = useRef<Strip | null>(null);
  const [near, setNear] = useState(false);
  const [within, setWithin] = useState(false);
  const [filmIndex, setFilmIndex] = useState(0);
  /** Tập đang xem của từng phim. */
  const [chosen, setChosen] = useState<Readonly<Record<string, number>>>({});
  /** Tập dự bị, mở sẵn cạnh tập đang xem. */
  const [spare, setSpare] = useState<string | null>(null);
  // Tự phát khi khung phim đã nằm yên trước mặt, tự dừng khi cuộn đi. Trình duyệt chỉ cho tự phát khi tắt tiếng,
  // nên mặc định tắt tiếng và có nút bật tiếng.
  const [onScreen, setOnScreen] = useState(false);
  const [playing, setPlaying] = useState(false);
  // Tập không tải được (kho phim trục trặc, hoặc bản xem thử không kèm phim): giữ khung hình, bỏ nút phát và báo một dòng.
  const [failed, setFailed] = useState<ReadonlySet<string>>(new Set());
  const [muted, setMuted] = useState(true);
  // Người xem tự bấm dừng thì không tự phát lại, cho tới khi họ sang phim hoặc tập khác.
  const pausedByUser = useRef(false), onScreenRef = useRef(false);
  const t = (vi: string, en: string) => (language === "vi" ? vi : en);

  const film = films[filmIndex], episode = chosen[film.code] ?? film.episodes[0].number, activeKey = videoKey(film.code, episode);
  const [touched, hands] = useTouched(activeKey);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const seen = new IntersectionObserver(([entry]) => entry.isIntersecting && setNear(true), { rootMargin: "200% 0px" });
    const reach = new IntersectionObserver(([entry]) => setWithin(entry.isIntersecting), { rootMargin: "100% 0px" });
    seen.observe(root);
    reach.observe(root);
    return () => {
      seen.disconnect();
      reach.disconnect();
    };
  }, []);

  // Dựng cuộn phim khi sắp cuộn tới.
  useEffect(() => {
    const root = rootRef.current;
    if (!root || !near) return;
    const staged = window.matchMedia(STAGED);
    // Mất bộ vẽ rồi thì ở lại bản đứng yên: canvas ấy không vẽ lại được nữa.
    let stop: (() => void) | null = null, gone = false, lost = false;
    const show = (on: boolean) => {
      onScreenRef.current = on;
      setOnScreen(on);
      if (!on) pausedByUser.current = false;
    };
    const plain = () => {
      root.dataset.mode = "plain";
      const seen = new IntersectionObserver(([entry]) => show(entry.isIntersecting), { threshold: 0.45 });
      seen.observe(root.querySelector(".reel-screen")!);
      stop = () => seen.disconnect();
    };
    const begin = async () => {
      stop?.();
      stop = null;
      if (!staged.matches || lost) return plain();
      root.dataset.mode = "live";
      const canvas = root.querySelector("canvas")!, small = window.innerWidth <= 760;
      const strip = stripRef.current ?? createStrip(canvas, () => {
        lost = true;
        stop?.();
        plain();
      });
      if (!strip) return plain();
      if (!stripRef.current) {
        stripRef.current = strip;
        await Promise.all(CODES.map((code, index) => strip.load(index, `/films/reel/${code}${small ? "-m" : ""}.webp`).catch(() => undefined)));
      }
      if (gone || stop) return;
      stop = run(root, strip, setFilmIndex, show);
    };
    void begin();
    const again = () => void begin();
    staged.addEventListener("change", again);
    return () => {
      gone = true;
      staged.removeEventListener("change", again);
      stop?.();
    };
  }, [near]);

  // Mép phim in tên từng phim, đổi theo ngôn ngữ.
  useEffect(() => {
    const root = rootRef.current;
    if (!root || !near) return;
    let gone = false;
    const lines = films.map((item) => (language === "vi" ? item.title : item.titleEn).toUpperCase());
    const font = `640 25px ${getComputedStyle(root).fontFamily}`;
    void document.fonts.load(font, lines.join("")).catch(() => undefined).then(() => {
      if (gone) return;
      stripRef.current?.print(writeEdge(lines, font), lines.length);
      window.dispatchEvent(new Event("scroll"));
    });
    return () => {
      gone = true;
    };
  }, [films, language, near]);

  // Đổi phim, đổi tập hoặc cuộn ra vào: dừng và nhả các tập khác, tập đang chọn phát khi đang xem và người xem chưa tự dừng.
  useEffect(() => {
    videos.current.forEach((video, key) => {
      video.muted = muted;
      if (key !== activeKey && !video.paused) video.pause();
      const [code, part] = key.split("-");
      holdFilm(video, within && (key === activeKey || key === spare), cutsOf(code, Number(part)));
    });
    const active = videos.current.get(activeKey);
    if (!active) return;
    if (onScreen && !pausedByUser.current) void active.play().catch(() => setPlaying(false));
    else if (!active.paused) active.pause();
  }, [activeKey, onScreen, near, muted, within, spare]);

  const goTo = (index: number) => {
    const root = rootRef.current, view = root?.querySelector<HTMLElement>(".reel-view");
    if (!root || !view) return;
    pausedByUser.current = false;
    setSpare(videoKey(films[index].code, chosen[films[index].code] ?? films[index].episodes[0].number));
    if (root.dataset.mode === "plain") {
      setFilmIndex(index);
      return;
    }
    const top = root.getBoundingClientRect().top + window.scrollY - BAR + (stopAt(index) / 100) * (view.offsetHeight + BAR);
    if (window.portfolioLenis) window.portfolioLenis.scrollTo(top, { duration: 1.3 + Math.abs(index - filmIndex) * 0.35 });
    else window.scrollTo({ top, behavior: "smooth" });
  };

  return (
    <div ref={rootRef} className="reel" data-mode="live" style={{ "--long": LONG } as CSSProperties}>
      <div className="reel-view">
        <canvas className="reel-canvas" aria-hidden="true" />
        <div className="reel-screen" data-shape={film.orientation} {...hands}>
          {near && films.flatMap((item) => item.episodes.map((part) => {
            const key = videoKey(item.code, part.number), active = key === activeKey;
            return (
              <video
                key={key}
                ref={(node) => {
                  if (node) videos.current.set(key, node);
                  else videos.current.delete(key);
                }}
                className="reel-video"
                data-active={active || undefined}
                poster={posterSrc(item.code)}
                preload="auto"
                playsInline
                muted={muted}
                controls={active && touched && !failed.has(key)}
                aria-label={`${language === "vi" ? item.title : item.titleEn} - ${t("tập", "episode")} ${part.number}`}
                aria-hidden={!active}
                tabIndex={active ? 0 : -1}
                onLoadedData={(event) => {
                  event.currentTarget.dataset.ready = "";
                }}
                onPlay={() => {
                  if (!active) return;
                  pausedByUser.current = false;
                  setPlaying(true);
                }}
                onPause={(event) => {
                  if (!active) return;
                  setPlaying(false);
                  // Dừng trong lúc đang xem (không phải do cuộn qua hay hết tập) là người xem tự dừng.
                  if (onScreenRef.current && !event.currentTarget.ended) pausedByUser.current = true;
                }}
                onVolumeChange={(event) => active && setMuted(event.currentTarget.muted)}
                onEmptied={() => active && setPlaying(false)}
                onError={({ currentTarget: video }) => video.hasAttribute("src") && video.dataset.fine === undefined && setFailed((current) => new Set(current).add(key))}
                onTimeUpdate={(event) => {
                  const video = event.currentTarget;
                  if (!active) return;
                  // Tiến độ tính trên cả phim (các tập cộng lại).
                  const total = item.episodes.reduce((sum, { seconds }) => sum + seconds, 0);
                  const before = item.episodes.reduce((sum, { number, seconds }) => (number < part.number ? sum + seconds : sum), 0);
                  barRef.current?.style.setProperty("--progress", String(Math.min(1, (before + video.currentTime) / total)));
                  // Sắp hết tập thì mở sẵn tập kế tiếp của cùng phim.
                  if (!video.duration || video.duration - video.currentTime > 15) return;
                  const next = item.episodes.find(({ number }) => number > part.number);
                  if (next) setSpare(videoKey(item.code, next.number));
                }}
                onEnded={() => {
                  const next = item.episodes.find(({ number }) => number > part.number);
                  if (next) setChosen((current) => ({ ...current, [item.code]: next.number }));
                }}
              />
            );
          }))}
          {failed.has(activeKey) && <p className="reel-missing" role="status">{t("Chưa tải được phim này", "This film couldn't load")}</p>}
          {near && !playing && !failed.has(activeKey) && (
            <button
              type="button"
              className="reel-play"
              aria-label={t(`Phát ${film.title} tập ${episode}`, `Play ${film.titleEn} episode ${episode}`)}
              onClick={() => {
                pausedByUser.current = false;
                void videos.current.get(activeKey)?.play().catch(() => undefined);
              }}
            >
              <Play size={26} fill="currentColor" />
            </button>
          )}
          {playing && muted && !failed.has(activeKey) && (
            <button type="button" className="reel-loud" onClick={() => setMuted(false)}>
              <VolumeX size={16} aria-hidden="true" /> <span>{t("Bật tiếng", "Unmute")}</span>
            </button>
          )}
        </div>

        <div className="reel-info">
          <div className="reel-name" key={film.code}>
            <p>{film.genre.split("|||")[language === "vi" ? 0 : 1]}</p>
            <h3>{language === "vi" ? film.title : film.titleEn}</h3>
          </div>
          <div className="reel-parts" role="group" aria-label={t("Chọn tập", "Choose episode")}>
            {film.episodes.map((part) => (
              <button
                key={part.number}
                type="button"
                aria-pressed={part.number === episode}
                onPointerEnter={() => setSpare(videoKey(film.code, part.number))}
                onFocus={() => setSpare(videoKey(film.code, part.number))}
                onClick={() => {
                  pausedByUser.current = false;
                  setChosen((current) => ({ ...current, [film.code]: part.number }));
                }}
              >
                {t("Tập", "Ep")} {part.number} <span>{clock(part.seconds)}</span>
              </button>
            ))}
          </div>
          <ul className="reel-picks" aria-label={t("Chọn phim", "Choose a film")}>
            {films.map((item, index) => (
              <li key={item.code}>
                <button
                  type="button"
                  aria-pressed={index === filmIndex}
                  aria-label={language === "vi" ? item.title : item.titleEn}
                  onPointerEnter={() => setSpare(videoKey(item.code, item.episodes[0].number))}
                  onFocus={() => setSpare(videoKey(item.code, item.episodes[0].number))}
                  onClick={() => goTo(index)}
                >
                  <Image src={posterSrc(item.code)} alt="" width={160} height={200} sizes="(max-width: 760px) 24vw, 160px" />
                  {index === filmIndex && <span ref={barRef} aria-hidden="true" />}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

/** Mỗi phim một dòng chữ nhỏ chạy dọc mép phim, như tên cuộn phim in sẵn của hãng. */
function writeEdge(lines: string[], font: string) {
  const sheet = document.createElement("canvas"), row = 40;
  sheet.width = 2048;
  sheet.height = row * lines.length;
  const pen = sheet.getContext("2d")!;
  pen.font = font;
  pen.fillStyle = "#fff";
  pen.textBaseline = "middle";
  pen.letterSpacing = "3px";
  lines.forEach((line, index) => {
    const y = index * row + row * 0.55;
    pen.save();
    pen.beginPath();
    pen.rect(0, index * row, sheet.width, row);
    pen.clip();
    pen.fillText(line, 20, y, 1000);
    pen.fillText(`▸ ${index + 1}`, 1120, y);
    pen.fillText("TRIỆU HỶ MEDIA", 1320, y);
    pen.restore();
  });
  return sheet;
}

/** Nối tay cuộn với cuộn phim: mỗi khung hình tính lại dải phim, đặt thẻ video lên khung chính, báo phim nào đang ở giữa. */
function run(root: HTMLElement, strip: Strip, onFilm: (index: number) => void, onShow: (on: boolean) => void) {
  const view = root.querySelector<HTMLElement>(".reel-view")!, screen = root.querySelector<HTMLElement>(".reel-screen")!, info = root.querySelector<HTMLElement>(".reel-info")!;
  const aim = { x: 0, y: 0 }, sway = { x: 0, y: 0 };
  let width = 0, height = 0, roll = layRoll(1, 1), film = -1, on = false, last: number | null = null, rush = 0, time = 0;
  const { fit, beat } = keepSharp(strip.resize);
  const scene = runScene(root, (dt) => {
    if (view.clientWidth !== width || view.clientHeight !== height) {
      width = view.clientWidth;
      height = view.clientHeight;
      roll = layRoll(width, height);
      fit(width, height);
      film = -1;
    }
    const at = ((BAR - root.getBoundingClientRect().top) / (height + BAR)) * 100;
    if (at < -106 || at > LONG + 106) return false;
    const ease = 1 - Math.exp(-dt * 5);
    sway.x += (aim.x - sway.x) * ease;
    sway.y += (aim.y - sway.y) * ease;
    time += dt;
    const pose = direct(at, roll, time, sway);
    // Vệt mờ theo tốc độ thật của dải phim, như phim quay với cửa trập mở nửa khung hình; đứng lại là nét ngay.
    const speed = last === null || !dt ? 0 : Math.abs(pose.now - last) / dt;
    last = pose.now;
    rush += (Math.min(0.14, speed * 0.009) - rush) * (1 - Math.exp(-dt * 20));
    beat(dt);
    strip.draw({ ...pose, rush });
    if (pose.film !== film) {
      film = pose.film;
      const { size } = roll.rest[film], { ratio } = roll.mains[film];
      screen.style.width = `${(roll.tall ? size : size * ratio).toFixed(1)}px`;
      screen.style.height = `${(roll.tall ? size / ratio : size).toFixed(1)}px`;
      screen.style.setProperty("--round", `${(size * 0.02).toFixed(1)}px`);
      onFilm(film);
    }
    screen.style.transform = pose.matrix;
    screen.style.opacity = pose.screen.toFixed(3);
    if (pose.screen > 0.5 !== on) {
      on = !on;
      screen.toggleAttribute("data-on", on);
      onShow(on);
    }
    info.style.setProperty("--in", smooth(seg(at, [-34, 6])).toFixed(3));
    return !pose.still || rush > 0.002 || Math.abs(aim.x - sway.x) + Math.abs(aim.y - sway.y) > 0.003;
  });
  // Con trỏ đưa máy quay nghiêng nhẹ; đang rê trên phim thì giữ khung hình thẳng cho dễ xem.
  const point = (event: PointerEvent) => {
    const calm = event.target instanceof Element && screen.contains(event.target);
    aim.x = calm ? 0 : event.clientX / window.innerWidth - 0.5;
    aim.y = calm ? 0 : event.clientY / window.innerHeight - 0.5;
    scene.wake();
  };
  const mouse = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  if (mouse) window.addEventListener("pointermove", point, { passive: true });
  scene.wake();
  return () => {
    scene.stop();
    window.removeEventListener("pointermove", point);
    screen.removeAttribute("style");
    screen.removeAttribute("data-on");
    if (on) onShow(false);
  };
}
