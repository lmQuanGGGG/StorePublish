"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import Image from "next/image";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowUpRight, Play, VolumeX, X } from "lucide-react";
import type { AiFilm, BrandWork, NewFilm } from "./data";

type Language = "vi" | "en";
type AiFilmsProps = { films: AiFilm[]; newFilms: NewFilm[]; posters: string[]; brands: BrandWork[]; language: Language; onQuote?: () => void };

function localize(value: string, language: Language) {
  const [vi, en] = value.split("|||");
  return language === "vi" ? vi : en || vi;
}

const formatDuration = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
// Đổi VIDEO_VERSION mỗi khi encode lại video: /films/* được cache 30 ngày nên phải đổi đường dẫn để lấy bản mới.
// v4: nén lại 720p ~1.5 Mbps (tập F0123 trước là 1080p 4.3 Mbps, mạng thường tải không kịp nên đứng hình).
const VIDEO_VERSION = 4;
// Tổng thời lượng các tập xem thử, dạng m:ss.
const filmLength = (film: AiFilm) => {
  const total = film.episodes.reduce((sum, episode) => sum + episode.seconds, 0);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
};
// Video phim nặng (một tập vượt 100MB, quá giới hạn tệp của GitHub) nên được đặt ở máy chủ riêng (Vercel Blob).
// NEXT_PUBLIC_FILMS_BASE_URL là địa chỉ gốc của kho đó; để trống thì đọc từ /films trong public như khi chạy máy nhà.
const FILMS_BASE_URL = (process.env.NEXT_PUBLIC_FILMS_BASE_URL ?? "").replace(/\/$/, "");
const videoSrc = (code: string, episode: number) => `${FILMS_BASE_URL}/films/${code}/tap-${episode}.mp4?v=${VIDEO_VERSION}`;
const posterSrc = (code: string) => `/films/posters/${code}.jpg`;
const videoKey = (code: string, episode: number) => `${code}-${episode}`;

/**
 * Gạt trang phẳng: tờ trên cùng bị gạt dần từ phải sang trái để lộ tờ bên dưới (tờ dưới thu nhẹ từ 1.08 về 1).
 * Hiệu ứng gạt chỉ dùng transform: khung tờ trượt sang trái, ảnh bên trong trượt ngược lại đúng bằng ấy,
 * nên ảnh đứng yên còn mép phải của tờ quét qua — không phải vẽ lại ảnh mỗi khung hình như clip-path.
 * Tên tờ và thanh tiến độ bên dưới đổi theo từng trang.
 */
function deckWipe(deck: HTMLElement): gsap.core.Timeline {
  const timeline = gsap.timeline();
  const stack = deck.querySelector<HTMLElement>("[data-brand-stack]");
  if (!stack) return timeline;
  const sheets = Array.from(stack.children) as HTMLElement[];
  const images = sheets.map((sheet) => sheet.querySelector<HTMLElement>("img"));
  const labels = gsap.utils.toArray<HTMLElement>("[data-brand-label]", deck);
  const bar = deck.querySelector<HTMLElement>("[data-brand-bar]");
  const count = sheets.length;

  // GSAP điều khiển transform nên tắt transition CSS (dành cho hover) để cuộn không bị trễ.
  sheets.forEach((sheet, index) => gsap.set(sheet, { xPercent: 0, scale: index === 0 ? 1 : 1.08, zIndex: count - index, transition: "box-shadow .5s ease" }));
  gsap.set(images, { xPercent: 0 });
  gsap.set(labels, { autoAlpha: (index: number) => (index === 0 ? 1 : 0), y: (index: number) => (index === 0 ? 0 : 14) });
  if (bar) gsap.set(bar, { scaleX: 1 / count, transformOrigin: "0% 50%" });

  for (let step = 0; step < count - 1; step += 1) {
    timeline
      .to(sheets[step], { xPercent: -100, duration: 1, ease: "power2.inOut" }, step)
      .to(images[step], { xPercent: 100, duration: 1, ease: "power2.inOut" }, step)
      .to(sheets[step + 1], { scale: 1, duration: 1, ease: "power2.out" }, step)
      .to(labels[step], { autoAlpha: 0, y: -14, duration: 0.35, ease: "power2.in" }, step + 0.2)
      .to(labels[step + 1], { autoAlpha: 1, y: 0, duration: 0.4, ease: "power2.out" }, step + 0.55);
    if (bar) timeline.to(bar, { scaleX: (step + 2) / count, duration: 1, ease: "power2.inOut" }, step);
  }
  return timeline;
}

// Rạp phim AI: chọn phim và tập ngay trên trang.
// Tải trước và giữ bộ nhớ đệm:
// - Video chỉ được gắn khi khu này sắp vào màn hình (IntersectionObserver, cách 800px).
// - Mọi tập giữ nguyên thẻ <video> sau khi gắn, nên đổi qua lại không phải tải lại từ đầu.
// - Tập đang xem preload="auto"; rê chuột hoặc focus vào phim/tập nào thì tập đó được "làm nóng" (preload="auto");
//   xem được một đoạn thì tự làm nóng tập kế tiếp. Các tập còn lại preload="none" (đã có poster) để không tranh
//   băng thông với tập đang phát; trước đây 7 tập cùng lấy metadata một lúc làm tập đầu khựng chờ tải.
// - Header Cache-Control dài hạn cho /films/* (next.config.ts) để lần sau mở lại lấy từ cache trình duyệt.
export default function AiFilms({ films, newFilms, posters, brands, language, onQuote }: AiFilmsProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const videoRefs = useRef(new Map<string, HTMLVideoElement>());
  const [mounted, setMounted] = useState(false);
  const [filmIndex, setFilmIndex] = useState(0);
  const [episode, setEpisode] = useState(films[0]?.episodes[0]?.number ?? 1);
  const [warm, setWarm] = useState<Set<string>>(() => new Set(films[0] ? [videoKey(films[0].code, films[0].episodes[0].number)] : []));
  // Tự phát khi màn chiếu vào khung nhìn, tự dừng khi cuộn qua. Trình duyệt chỉ cho tự phát khi tắt tiếng,
  // nên mặc định tắt tiếng và có nút bật tiếng.
  const [inView, setInView] = useState(false);
  const [playing, setPlaying] = useState(false);
  // Tập không tải được (kho phim trục trặc, hoặc bản xem thử không kèm phim): giữ poster, bỏ nút phát và báo một dòng.
  const [failed, setFailed] = useState<ReadonlySet<string>>(new Set());
  const [muted, setMuted] = useState(true);
  // Đoạn ngắn của phim mới, mở trong cửa sổ nổi. from là vị trí poster vừa bấm, cửa sổ phóng to ra từ đó.
  const [clip, setClip] = useState<{ film: NewFilm; from: CSSProperties } | null>(null);
  const clipRef = useRef<HTMLDialogElement>(null);
  // Thanh tiến độ trên thẻ phim đang chọn: cập nhật thẳng biến CSS, không render lại cả khu mỗi lần timeupdate.
  const pickProgressRef = useRef<HTMLSpanElement>(null);
  // Người xem tự bấm dừng khi đang ở khu này thì không tự phát lại, cho tới khi họ chọn phim hoặc tập khác.
  const pausedByUser = useRef(false);
  const inViewRef = useRef(false);
  const t = (vi: string, en: string) => (language === "vi" ? vi : en);

  const film = films[filmIndex];
  const activeKey = film ? videoKey(film.code, episode) : "";

  const warmUp = (key: string) => setWarm((current) => (current.has(key) ? current : new Set(current).add(key)));

  // Gắn video khi khu phim sắp vào màn hình.
  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setMounted(true);
          observer.disconnect();
        }
      },
      { rootMargin: "800px 0px" },
    );
    observer.observe(section);
    return () => observer.disconnect();
  }, []);

  // Mở cửa sổ xem đoạn ngắn: giữ trang đứng yên trong lúc xem.
  useEffect(() => {
    const dialog = clipRef.current;
    if (!dialog || !clip) return;
    if (!dialog.open) dialog.showModal();
    window.portfolioLenis?.stop();
    return () => window.portfolioLenis?.start();
  }, [clip]);

  // Theo dõi màn chiếu: hơn 45% nằm trong khung nhìn thì coi là đang xem.
  useEffect(() => {
    const section = sectionRef.current;
    const screen = section?.querySelector<HTMLElement>("[data-films-screen]");
    if (!screen) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        inViewRef.current = entry.isIntersecting;
        setInView(entry.isIntersecting);
        if (!entry.isIntersecting) pausedByUser.current = false;
      },
      { threshold: 0.45 },
    );
    observer.observe(screen);
    return () => observer.disconnect();
  }, []);

  // Đổi tập hoặc cuộn ra vào: dừng các tập khác, tập đang chọn phát khi đang xem và người xem chưa tự dừng.
  useEffect(() => {
    videoRefs.current.forEach((video, key) => {
      video.muted = muted;
      if (key !== activeKey && !video.paused) video.pause();
    });
    const active = videoRefs.current.get(activeKey);
    if (!active) return;
    if (inView && !pausedByUser.current) void active.play().catch(() => setPlaying(false));
    else if (!active.paused) active.pause();
  }, [activeKey, inView, mounted, muted]);

  // Hiệu ứng vào cảnh: màn chiếu dựng lên từ mặt phẳng, dải poster trôi theo cuộn.
  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    gsap.registerPlugin(ScrollTrigger);
    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
      gsap.fromTo(
        section.querySelector("[data-films-screen]"),
        { rotationX: 38, scale: 0.82, y: 120, opacity: 0.2 },
        { rotationX: 0, scale: 1, y: 0, opacity: 1, ease: "power2.out", scrollTrigger: { trigger: section.querySelector("[data-films-cinema]"), start: "top 95%", end: "top 35%", scrub: 0.8 } },
      );
      gsap.utils.toArray<HTMLElement>("[data-films-pick]", section).forEach((card, index) => {
        gsap.fromTo(
          card,
          { rotationY: -55, x: 80, opacity: 0 },
          { rotationY: 0, x: 0, opacity: 1, ease: "power2.out", scrollTrigger: { trigger: card, start: "top 100%", end: `top ${70 - index * 4}%`, scrub: 0.7 } },
        );
      });
      gsap.utils.toArray<HTMLElement>("[data-poster-row]", section).forEach((row, index) => {
        gsap.fromTo(
          row,
          { xPercent: index % 2 === 0 ? 0 : -30 },
          { xPercent: index % 2 === 0 ? -30 : 0, ease: "none", scrollTrigger: { trigger: section.querySelector("[data-poster-wall]"), start: "top bottom", end: "bottom top", scrub: 0.6 } },
        );
      });
      gsap.utils.toArray<HTMLElement>("[data-brand-stack]", section).forEach((stack) => {
        gsap.fromTo(
          stack,
          { y: 70, scale: 0.94, opacity: 0 },
          { y: 0, scale: 1, opacity: 1, ease: "power3.out", scrollTrigger: { trigger: stack, start: "top 100%", end: "top 60%", scrub: 0.7 } },
        );
      });
    });

    // Xấp menu: tới nơi thì khoá trang, cuộn để gạt lần lượt từng tờ, gạt xong mới cuộn tiếp.
    // Desktop khoá cả hai xấp cùng lúc; mobile hai xấp xếp dọc nên khoá từng xấp.
    media.add(
      { desktop: "(min-width: 701px) and (prefers-reduced-motion: no-preference)", mobile: "(max-width: 700px) and (prefers-reduced-motion: no-preference)" },
      (context) => {
        const pin = section.querySelector<HTMLElement>("[data-brand-pin]");
        const decks = gsap.utils.toArray<HTMLElement>(".brand-deck", section).filter((deck) => deck.querySelector("[data-brand-stack]"));
        const pinOptions = (trigger: HTMLElement, steps: number) => ({
          trigger,
          pin: true,
          start: () => (trigger.offsetHeight < window.innerHeight ? "center center" : "top top"),
          end: () => `+=${window.innerHeight * (0.5 + steps * 0.55)}`,
          scrub: 0.8,
          invalidateOnRefresh: true,
        });
        // Phim mới: trên desktop, ba poster bay lên gom thành một xấp xoè trong lúc khu này trồi vào màn hình;
        // tới giữa màn thì khoá trang, xấp chia ra ba chỗ, ảnh lùi về và chữ trồi lên.
        // Mobile là một hàng vuốt ngang, từng tấm dựng lên khi cuộn tới.
        const newPin = section.querySelector<HTMLElement>("[data-new-pin]");
        const newCards = gsap.utils.toArray<HTMLElement>("[data-new-film]", section);
        if (newPin && newCards.length && context.conditions?.desktop) {
          const toCenter = (card: HTMLElement) => {
            const list = card.parentElement;
            if (!list) return 0;
            return list.offsetWidth / 2 - (card.offsetLeft + card.offsetWidth / 2);
          };
          const middle = (newCards.length - 1) / 2;
          // Hiệu ứng bắt đầu khi khu này còn cách đỉnh màn 80%, sớm hơn lúc khoá trang, và kết thúc cùng lúc hết khoá.
          const pinTop = () => Math.max(0, (window.innerHeight - newPin.offsetHeight) / 2);
          const pinLength = () => window.innerHeight * 1.15;
          ScrollTrigger.create({ trigger: newPin, pin: true, start: () => `top ${pinTop()}`, end: () => `+=${pinLength()}`, invalidateOnRefresh: true });
          const deal = gsap.timeline({
            defaults: { ease: "power2.inOut" },
            scrollTrigger: { trigger: newPin, start: "top 80%", end: () => `+=${window.innerHeight * 0.8 - pinTop() + pinLength()}`, scrub: 0.8, invalidateOnRefresh: true },
          });
          newCards.forEach((card, index) => {
            const offset = index - middle;
            const poster = card.querySelector(".films-new-poster > img");
            const copy = card.querySelectorAll(".films-new-text > *");
            deal
              .fromTo(card,
                { x: () => toCenter(card), y: 260, z: -500, rotationX: 70, rotationZ: offset * 24, scale: 0.6, opacity: 0, zIndex: index + 1, transformPerspective: 1400, transformOrigin: "50% 100%" },
                { y: offset === 0 ? -30 : 0, z: -index * 30, rotationX: 0, rotationZ: offset * 9, scale: 0.82, opacity: 1, duration: 0.5, ease: "power3.out" }, index * 0.08)
              .to(card, { x: 0, y: 0, z: 0, rotationZ: 0, scale: 1, duration: 0.6 }, 0.75 + Math.abs(offset) * 0.06)
              .fromTo(card, { rotationY: offset * -38 }, { rotationY: 0, duration: 0.6, ease: "back.out(1.6)" }, 0.75 + Math.abs(offset) * 0.06)
              .fromTo(poster, { scale: 1.3 }, { scale: 1, duration: 0.7 }, 0.95 + index * 0.05)
              // set riêng ở đầu thay vì fromTo: fromTo có stagger bị mất trạng thái đầu mỗi lần ScrollTrigger tính lại, chữ hiện ra quá sớm.
              .set(copy, { y: 34, opacity: 0 }, 0)
              .to(copy, { y: 0, opacity: 1, duration: 0.35, stagger: 0.07, ease: "power3.out" }, 1.25 + index * 0.06);
          });
          deal.to({}, { duration: 0.3 });
        } else if (newCards.length) {
          newCards.forEach((card, index) => {
            gsap.fromTo(card, { rotationX: -50, y: 60, opacity: 0, transformPerspective: 1000 },
              { rotationX: 0, y: 0, opacity: 1, ease: "power3.out", scrollTrigger: { trigger: card, start: "top 100%", end: `top ${76 - index * 7}%`, scrub: 0.7 } });
          });
        }

        // Qua mốc màn rộng/hẹp thì các pin ở đây được tạo lại sau cùng: xếp lại để lần tính vị trí kế tiếp đi từ trên xuống.
        ScrollTrigger.sort();

        if (!pin || !decks.length) return;
        const pageCount = (deck: HTMLElement) => deck.querySelector("[data-brand-stack]")?.children.length ?? 1;
        if (context.conditions?.desktop) {
          const steps = Math.max(...decks.map((deck) => pageCount(deck) - 1));
          const master = gsap.timeline({ scrollTrigger: pinOptions(pin, steps) });
          decks.forEach((deck, index) => master.add(deckWipe(deck), index * 0.12));
          master.to({}, { duration: 0.35 });
        } else {
          decks.forEach((deck) => {
            const timeline = gsap.timeline({ scrollTrigger: pinOptions(deck, pageCount(deck) - 1) });
            timeline.add(deckWipe(deck)).to({}, { duration: 0.35 });
          });
        }
      },
    );

    // Các pin phía trên (dự án, ứng dụng) có thể được tạo sau pin này: xếp lại thứ tự rồi tính lại vị trí.
    const frame = requestAnimationFrame(() => {
      ScrollTrigger.sort();
      ScrollTrigger.refresh();
    });
    return () => {
      cancelAnimationFrame(frame);
      media.revert();
    };
  }, []);

  if (!film) return null;

  const selectEpisode = (number: number) => {
    pausedByUser.current = false;
    setEpisode(number);
  };

  const selectFilm = (index: number) => {
    const next = films[index];
    pausedByUser.current = false;
    setFilmIndex(index);
    setEpisode(next.episodes[0].number);
    warmUp(videoKey(next.code, next.episodes[0].number));
  };

  // Cửa sổ phóng to ra từ đúng poster vừa bấm: đo khoảng cách từ poster tới giữa màn hình.
  const openClip = (item: NewFilm, card: HTMLElement) => {
    const box = (card.querySelector(".films-new-poster") ?? card).getBoundingClientRect();
    const from = {
      "--from-x": `${Math.round(box.left + box.width / 2 - window.innerWidth / 2)}px`,
      "--from-y": `${Math.round(box.top + box.height / 2 - window.innerHeight / 2)}px`,
    } as CSSProperties;
    setClip({ film: item, from });
  };

  const posterRows = [posters, [...posters].reverse()];

  return (
    <section ref={sectionRef} className="ai-films section-pad" id="films" aria-labelledby="ai-films-title">
      <div className="ai-films-head">
        <p className="eyebrow">{t("Phim AI & thiết kế", "AI film & design")}</p>
        <h2 id="ai-films-title">
          AI Film <em>Studio</em>
        </h2>
        <p className="ai-films-summary">
          {t(
            "Sản xuất phim ngắn bằng AI trọn quy trình tại Triệu Hỷ Media: kịch bản, phân cảnh, tạo hình nhân vật, dựng, lồng tiếng; cùng poster phim và bộ nhận diện thương hiệu",
            "End-to-end AI short film production at Trieu Hy Media: script, storyboard, character design, editing, voice-over; plus film posters and brand identity",
          )}
          {onQuote && (
            <button type="button" className="ai-films-cta" onClick={onQuote}>
              {t("Tính phí làm phim AI", "Quote an AI film")} <ArrowUpRight size={14} />
            </button>
          )}
        </p>
      </div>

      <div className="films-cinema" data-films-cinema>
        <div className="films-screen-wrap">
          <div className="films-ambient" aria-hidden="true" style={{ backgroundImage: `url(${posterSrc(film.code)})` }} />
          <div className={`films-screen films-screen--${film.orientation}`} data-films-screen>
            {mounted ? (
              films.flatMap((item) =>
                item.episodes.map((ep) => {
                  const key = videoKey(item.code, ep.number);
                  const active = key === activeKey;
                  return (
                    <video
                      key={key}
                      ref={(node) => {
                        if (node) videoRefs.current.set(key, node);
                        else videoRefs.current.delete(key);
                      }}
                      className="films-video"
                      data-active={active || undefined}
                      src={videoSrc(item.code, ep.number)}
                      poster={posterSrc(item.code)}
                      preload={active || warm.has(key) ? "auto" : "none"}
                      playsInline
                      muted={muted}
                      controls={active && !failed.has(key)}
                      aria-hidden={!active}
                      tabIndex={active ? 0 : -1}
                      onPlay={() => {
                        if (!active) return;
                        pausedByUser.current = false;
                        setPlaying(true);
                      }}
                      onPause={(event) => {
                        if (!active) return;
                        setPlaying(false);
                        // Dừng trong lúc đang xem (không phải do cuộn qua hay hết tập) là người xem tự dừng.
                        if (inViewRef.current && !event.currentTarget.ended) pausedByUser.current = true;
                      }}
                      onVolumeChange={(event) => active && setMuted(event.currentTarget.muted)}
                      onError={() => setFailed((current) => new Set(current).add(key))}
                      onTimeUpdate={(event) => {
                        const video = event.currentTarget;
                        if (!active) return;
                        // Tiến độ tính trên cả phim (các tập cộng lại), hiện ở đáy thẻ đang chọn.
                        const total = item.episodes.reduce((sum, candidate) => sum + candidate.seconds, 0);
                        const before = item.episodes.filter((candidate) => candidate.number < ep.number).reduce((sum, candidate) => sum + candidate.seconds, 0);
                        pickProgressRef.current?.style.setProperty("--progress", String(Math.min(1, (before + video.currentTime) / total)));
                        // Xem được 20% thì làm nóng tập kế tiếp của cùng phim.
                        if (!video.duration || video.currentTime / video.duration < 0.2) return;
                        const nextEpisode = item.episodes.find((candidate) => candidate.number > ep.number);
                        if (nextEpisode) warmUp(videoKey(item.code, nextEpisode.number));
                      }}
                      onEnded={() => {
                        const nextEpisode = item.episodes.find((candidate) => candidate.number > ep.number);
                        if (nextEpisode) setEpisode(nextEpisode.number);
                      }}
                    />
                  );
                }),
              )
            ) : (
              <Image className="films-video" data-active src={posterSrc(film.code)} alt="" fill sizes="(max-width: 999px) 90vw, 50vw" />
            )}
            {failed.has(activeKey) && (
              <p className="films-missing" role="status">
                {t("Chưa tải được phim này", "This film couldn't load")}
              </p>
            )}
            {!playing && !failed.has(activeKey) && (
              <button
                type="button"
                className="films-play"
                aria-label={t(`Phát ${film.title} tập ${episode}`, `Play ${film.titleEn} episode ${episode}`)}
                onClick={() => {
                  pausedByUser.current = false;
                  void videoRefs.current.get(activeKey)?.play().catch(() => undefined);
                }}
              >
                <Play size={26} fill="currentColor" />
              </button>
            )}
            {playing && muted && !failed.has(activeKey) && (
              <button type="button" className="films-unmute" onClick={() => setMuted(false)}>
                <VolumeX size={15} /> {t("Bật tiếng", "Unmute")}
              </button>
            )}
          </div>
          <div className="films-now">
            <div>
              <p className="films-now-genre">{localize(film.genre, language)}</p>
              <h3>{language === "vi" ? film.title : film.titleEn}</h3>
            </div>
            <div className="films-episodes" role="group" aria-label={t("Chọn tập", "Choose episode")}>
              {film.episodes.map((ep) => (
                <button
                  type="button"
                  key={ep.number}
                  className="films-episode"
                  aria-pressed={ep.number === episode}
                  onPointerEnter={() => warmUp(videoKey(film.code, ep.number))}
                  onFocus={() => warmUp(videoKey(film.code, ep.number))}
                  onClick={() => selectEpisode(ep.number)}
                >
                  {t("Tập", "Ep")} {ep.number} <span>{formatDuration(ep.seconds)}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <ul className="films-picker" aria-label={t("Chọn phim", "Choose a film")}>
          {films.map((item, index) => (
            <li key={item.code} data-films-pick>
              <button
                type="button"
                className="films-pick"
                aria-pressed={index === filmIndex}
                onPointerEnter={() => warmUp(videoKey(item.code, item.episodes[0].number))}
                onFocus={() => warmUp(videoKey(item.code, item.episodes[0].number))}
                onClick={() => selectFilm(index)}
              >
                <span className="films-pick-poster">
                  <Image src={posterSrc(item.code)} alt={item.title} width={360} height={450} sizes="(max-width: 700px) 45vw, 260px" />
                  <span className="films-pick-shine" aria-hidden="true" />
                  {index === filmIndex && (
                    <>
                      <span className="films-pick-live" data-playing={playing || undefined}>
                        <span className="films-pick-bars" aria-hidden="true"><i /><i /><i /></span>
                        {playing ? t("Đang phát", "Now playing") : t("Đang chọn", "Selected")}
                      </span>
                      <span className="films-pick-progress" ref={pickProgressRef} aria-hidden="true" />
                    </>
                  )}
                </span>
                <span className="films-pick-caption">
                  <b className="films-pick-rank" aria-hidden="true">{index + 1}</b>
                  <span className="films-pick-text">
                    <strong>{language === "vi" ? item.title : item.titleEn}</strong>
                    <small>{localize(item.genre, language).split(",")[0]} - {item.episodes.length} {t("tập", "eps")} - {filmLength(item)}</small>
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div className="films-block" data-new-pin>
        <div className="films-new-head">
          <h3 className="films-title">{t("Phim mới", "New films")}</h3>
          <p>{t("Chạm vào poster để xem đoạn ngắn", "Tap a poster to watch a short clip")}</p>
        </div>
        <ul className="films-new-list">
          {newFilms.map((item) => {
            const title = localize(item.title, language);
            const card = (
              <>
                <span className="films-new-poster">
                  <Image src={`/films/new/${item.code}.webp`} alt={t(`Poster ${title}`, `${title} poster`)} width={1080} height={1620} sizes="(max-width: 700px) 66vw, 30vw" />
                  {item.clip && <span className="films-new-play"><Play size={13} fill="currentColor" aria-hidden="true" /> {t("Xem đoạn ngắn", "Watch clip")}</span>}
                </span>
                <span className="films-new-text">
                  <strong>{title}</strong>
                  {item.line && <span>{localize(item.line, language)}</span>}
                  <small>{localize(item.note, language)}</small>
                </span>
              </>
            );
            return (
              <li key={item.code} data-new-film>
                {item.clip ? (
                  <button type="button" className="films-new" data-tilt="7" onClick={(event) => openClip(item, event.currentTarget)}>{card}</button>
                ) : (
                  <div className="films-new" data-tilt="7">{card}</div>
                )}
              </li>
            );
          })}
        </ul>
        <dialog
          ref={clipRef}
          className="film-clip"
          style={clip?.from}
          aria-label={clip ? localize(clip.film.title, language) : undefined}
          onClose={() => setClip(null)}
          onClick={(event) => event.target === event.currentTarget && clipRef.current?.close()}
        >
          {clip && (
            <>
              <video src={`/films/new/${clip.film.code}.mp4`} width={1280} height={720} autoPlay loop muted playsInline controls />
              <div className="film-clip-bar">
                <p>
                  <strong>{localize(clip.film.title, language)}</strong>
                  <span>{t("Đoạn ngắn, không tiếng", "Short clip, no sound")}</span>
                </p>
                <button type="button" onClick={() => clipRef.current?.close()} aria-label={t("Đóng", "Close")}><X size={18} /></button>
              </div>
            </>
          )}
        </dialog>
      </div>

      <div className="films-subhead">
        <h3 className="films-title">{t("Poster phim", "Film posters")}</h3>
      </div>
      <div className="films-poster-wall" data-poster-wall aria-hidden="true">
        <div className="films-poster-plane">
          {posterRows.map((row, rowIndex) => (
            <div className="films-poster-row" data-poster-row key={rowIndex}>
              {[...row, ...row].map((code, index) => (
                <Image key={`${rowIndex}-${index}`} className="films-poster" src={posterSrc(code)} alt="" width={216} height={270} sizes="216px" />
              ))}
            </div>
          ))}
        </div>
      </div>

      <div className="films-block">
        <div className="brand-pin" data-brand-pin>
        <h3 className="films-title">{t("Nhận diện thương hiệu", "Brand identity")}</h3>
        <div className="brand-decks">
          {brands
            .filter((brand) => brand.gallery?.length)
            .map((brand) => (
              <article className="brand-deck" key={brand.name}>
                <div className="brand-deck-stack" data-brand-stack>
                  {brand.gallery?.map((sheet, index) => (
                    <a
                      key={sheet.src}
                      className="brand-sheet"
                      href={sheet.src}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ "--sheet": index } as CSSProperties}
                      aria-label={`${brand.name} - ${localize(sheet.label, language)}`}
                    >
                      <Image src={sheet.src} alt={`${brand.name} - ${localize(sheet.label, language)}`} width={800} height={566} sizes="(max-width: 999px) 80vw, 40vw" />
                    </a>
                  ))}
                </div>
                <div className="brand-deck-pages" aria-hidden="true">
                  <span className="brand-deck-labels">
                    {brand.gallery?.map((sheet, index) => (
                      <span className="brand-deck-label" data-brand-label key={`label-${sheet.src}`}>
                        <b>{String(index + 1).padStart(2, "0")} / {String(brand.gallery?.length ?? 0).padStart(2, "0")}</b>
                        {localize(sheet.label, language)}
                      </span>
                    ))}
                  </span>
                  <i className="brand-deck-bar"><b data-brand-bar /></i>
                </div>
                <div className="brand-deck-meta">
                  <strong>{brand.name}</strong>
                  <span>{localize(brand.desc, language)}</span>
                </div>
              </article>
            ))}
        </div>
        </div>
      </div>
    </section>
  );
}
