"use client";

import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import Image from "next/image";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowUpRight } from "lucide-react";
import { BAR, runScene } from "../lower/scene";
import { clamp01, mix, smooth } from "../stage/timeline";
import type { PublishedApp, PublishedWeb } from "./data";
import { createStoreFilm, FILM_END, FILM_FLOATING, prefersSmallFilm } from "./storeFilm";
import { faces, floating, PLAIN } from "./apps/faces";
import { covering, glide, layOut, matched, nearest, poseOf, stepper, type Layout, type Pose } from "./apps/orb";
import "./apps/apps.css";

type Language = "vi" | "en";
type PublishedAppsProps = { apps: PublishedApp[]; webs: PublishedWeb[]; language: Language };
type OrbLink = { href: string; label: string };
type OrbItem = { name: string; tint: string; publisher: string; desc: string; icon: string; wide?: boolean; badge?: string; links: OrbLink[] };

/** Trên điện thoại, cảnh phim tiến lại gần chừng này lúc app bay ra. */
const CLOSER = 1.32;
/** Quãng nghỉ ở thẻ đầu và thẻ cuối, tính bằng số màn hình cuộn. */
const LEAD = 0.22, TAIL = 0.42;
/** Bề ngang thẻ chính trên từng loại màn hình (layOut trong orb.ts); lưới tĩnh trên điện thoại thì ảnh rộng gần hết màn hình. */
const PHOTO_SIZES = "(prefers-reduced-motion: reduce) and (max-width: 640px) 90vw, (orientation: portrait) 72vw, 28.5vw";

/** Từ ghép và tên riêng, không để rời ra hai dòng. */
const WHOLE = /dự án|Đà Nẵng|[Aa]n [Tt]oàn|Về Nhà|quen thuộc|kịch bản|phân cảnh|kiểm soát|ra vào|toàn bộ|ở gần|nhiều tập|luyện thi|giọng đọc|siêu ứng dụng|doanh nghiệp|hồ sơ|hộ dân|lái hộ|Mini Apps?|Super Apps?|Da Nang|\d+ workflows?|\(VI, EN, ZH\)/g;
const whole = (text: string) => text.replace(WHOLE, (words) => words.replaceAll(" ", "\u00a0"));

function localize(value: string, language: Language) {
  const [vi, en] = value.split("|||");
  return whole(language === "vi" ? vi : en || vi);
}

// Mở đầu: điện thoại quay lại, các app bay ra khỏi màn hình (storeFilm.ts). Mỗi icon đang lơ lửng nở thành một tấm thẻ,
// cả bầy cuốn vào thành một vòng tròn lớn (orb.ts). Sau đó cuộn tới đâu vòng xoay từng nấc tới đó, thẻ nào tới chỗ chính thì
// tên, lời giới thiệu và nút của dự án đó hiện ra. Bấm vào thẻ khác hoặc dùng phím mũi tên thì trang cuộn tới đúng thẻ ấy.
export default function PublishedApps({ apps, webs, language }: PublishedAppsProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const goRef = useRef<(index: number, focus?: boolean) => void>(() => undefined);
  const [filmWorks, setFilmWorks] = useState(true); // không tải được ảnh thì bỏ đoạn điện thoại, vào thẳng vòng thẻ
  const t = (vi: string, en: string) => (language === "vi" ? vi : en);

  const items: OrbItem[] = [
    ...apps.map((app) => ({
      ...app,
      desc: localize(app.desc, language),
      links: [
        ...(app.appStore ? [{ href: app.appStore, label: "App Store" }] : []),
        ...(app.googlePlay ? [{ href: app.googlePlay, label: "Google Play" }] : []),
        ...(app.web ? [{ href: app.web, label: "Website" }] : []),
      ],
    })),
    ...webs.map((web) => ({
      ...web,
      desc: localize(web.desc, language),
      links: web.url ? [{ href: web.url, label: t("Mở website", "Visit site") }] : [],
    })),
  ];
  const count = items.length;

  useEffect(() => {
    const section = sectionRef.current, pin = section?.querySelector<HTMLElement>("[data-apps-pin]");
    const filmBox = section?.querySelector<HTMLElement>("[data-apps-film]"), canvas = filmBox?.querySelector("canvas");
    const filmTitle = section?.querySelector<HTMLElement>("[data-film-title]"), head = section?.querySelector<HTMLElement>("[data-apps-head]");
    const rows = Array.from(section?.querySelectorAll<HTMLElement>("[data-orb-item]") ?? []);
    const cards = rows.map((row) => row.querySelector<HTMLButtonElement>("[data-orb-card]")).filter((card) => card !== null);
    if (!section || !pin || !filmBox || !canvas || !filmTitle || !head || cards.length !== count) return;
    gsap.registerPlugin(ScrollTrigger);

    const media = gsap.matchMedia();
    media.add({ mobile: "(max-width: 700px)", motion: "(prefers-reduced-motion: no-preference)", calm: "(prefers-reduced-motion: reduce)" }, (context) => {
      if (!context.conditions?.motion) {
        // Lưới tĩnh: tên và nút nằm ngay dưới ảnh, bấm vào ảnh không có gì xảy ra nên phím Tab bỏ qua ảnh.
        for (const card of cards) card.inert = true;
        return () => {
          for (const card of cards) card.inert = false;
        };
      }
      const mobile = Boolean(context.conditions.mobile);

      // Thời gian của timeline tính bằng số màn hình đã cuộn: điện thoại quay lại rồi app bay ra, các icon lơ lửng một chút,
      // icon nở thành thẻ và cuốn vào vòng, rồi vòng xoay qua từng thẻ.
      const [burst, hold] = !filmWorks ? [0, 0] : mobile ? [1.35, 0.22] : [1.75, 0.3];
      const rise = burst + hold, gather = mobile ? 1.05 : 1.25, per = mobile ? 0.34 : 0.3;
      const ring = rise + gather + LEAD, total = ring + (count - 1) * per + TAIL;

      pin.toggleAttribute("data-film", filmWorks);
      const film = filmWorks
        ? createStoreFilm({
            canvas,
            size: mobile || prefersSmallFilm() ? "sm" : "lg",
            onFirst: () => filmBox.setAttribute("data-ready", ""),
            onFail: () => setFilmWorks(false),
          })
        : null;
      const nearby = new IntersectionObserver((entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        film?.load();
        nearby.disconnect();
      }, { rootMargin: "200% 0px" });
      if (film) nearby.observe(pin);

      const steps = stepper(), show = { fly: 0 }, sway = { x: 0, y: 0, toX: 0, toY: 0 };
      let layout: Layout, starts: (Pose | null)[] = [], scrolled = 0, active = -1, drawn = "";

      const fit = () => {
        const width = pin.clientWidth, height = pin.clientHeight, zoom = film && mobile ? CLOSER : 1, size = filmBox.offsetWidth;
        layout = layOut(width, height, BAR);
        const { card, x, y, info, side, upright, foot } = layout;
        const values = { card, "ring-x": x, "ring-y": y, "info-x": info.x, "info-y": info.y, "info-w": info.width, "side-x": side?.x ?? 0, "side-w": side?.width ?? 0 };
        for (const [name, value] of Object.entries(values)) pin.style.setProperty(`--${name}`, `${value.toFixed(1)}px`);
        pin.toggleAttribute("data-upright", upright);
        pin.toggleAttribute("data-side", Boolean(side));
        pin.toggleAttribute("data-foot", foot);
        pin.setAttribute("data-laid", "");
        const spotX = (at: number) => filmBox.offsetLeft + size * (0.5 + (at - 0.5) * zoom), spotY = (at: number) => filmBox.offsetTop + size * (0.5 + (at - 0.5) * zoom);
        starts = rows.map(({ dataset: { name = "" } }) => {
          const icon = film ? floating[name] : undefined, spot = faces[name]?.spot ?? PLAIN;
          return icon ? matched({ x: spotX(icon[0]), y: spotY(icon[1]), size: icon[2] * size * zoom, turn: icon[3] }, spot, card) : null;
        });
        drawn = "";
      };

      const activate = (index: number) => {
        if (index === active) return;
        rows[active]?.removeAttribute("data-on");
        cards[active]?.removeAttribute("aria-current");
        active = index;
        if (index < 0) return;
        rows[index].setAttribute("data-on", "");
        cards[index].setAttribute("aria-current", "true");
        // Cả vòng chỉ có một thẻ nhận phím Tab, các thẻ còn lại đi bằng phím mũi tên.
        cards.forEach((card, at) => (card.tabIndex = at === index ? 0 : -1));
      };

      const place = () => {
        const { fly } = show, still = steps.at === Math.round(steps.at), dot = window.devicePixelRatio || 1;
        const cover = fly < 1 ? null : covering(steps.at, count, layout);
        cards.forEach((card, index) => {
          const away = nearest(index - steps.at, count), rank = Math.abs(away), near = 1 - (2 * rank) / count;
          let pose = poseOf(away, count, layout), seen = 1;
          // Từng tấm hiện ra ngay trên icon của nó, rồi thẻ nhỏ ở xa vào chỗ trước, thẻ chính đáp xuống sau cùng.
          // Dự án không có icon trong phim thì nở ra ngay tại chỗ của nó trên vòng.
          const start = starts[index];
          if (fly < 1 && start) {
            pose = glide(start, pose, layout, (fly - 0.16 - 0.28 * near) / 0.56);
            seen = clamp01((fly - 0.09 * near) / 0.06);
          } else if (fly < 1) {
            seen = smooth(clamp01((fly - (film ? 0.34 : 0.04) - 0.3 * near) / 0.26));
            pose.scale *= mix(0.72, 1, seen);
          }
          // Gần người xem thì đi theo con trỏ nhiều hơn một chút, nên cả vòng có chiều sâu.
          const x = pose.x + sway.x * (4 + 16 * pose.scale), y = pose.y + sway.y * (3 + 11 * pose.scale), sharp = still && !rank && fly === 1;
          card.style.transform = `translate3d(${sharp ? Math.round(x * dot) / dot : x.toFixed(2)}px, ${sharp ? Math.round(y * dot) / dot : y.toFixed(2)}px, 0)${pose.turn ? ` rotate(${pose.turn.toFixed(2)}deg)` : ""} scale(${pose.scale.toFixed(4)})`;
          const over = cover?.next === index, level = String(over ? count * 2 + 1 : count * 2 - Math.floor(rank * 2));
          if (card.style.zIndex !== level) card.style.zIndex = level;
          card.style.clipPath = !over ? "" : layout.upright ? `inset(-40% -40% -60% ${cover.cut.toFixed(1)}px)` : `inset(-40% -40% ${cover.cut.toFixed(1)}px -40%)`;
          const shade = seen.toFixed(3);
          if (card.style.opacity !== shade) {
            card.style.opacity = shade;
            card.style.pointerEvents = seen > 0.5 ? "" : "none";
          }
        });
        activate(fly > 0.9 ? (Math.round(steps.at) + count) % count : -1);
      };

      // Timeline chạy theo tay cuộn; vòng thẻ đọc thẳng vị trí cuộn rồi tự lướt từng nấc.
      const timeline = gsap.timeline({
        defaults: { ease: "none" },
        onUpdate: () => scene.wake(),
        scrollTrigger: { trigger: pin, start: "top top", end: () => `+=${window.innerHeight * total}`, pin: true, scrub: 0.8, invalidateOnRefresh: true },
      });
      const trigger = timeline.scrollTrigger;
      const scene = runScene(pin, (dt, now) => {
        const wanted = Math.min(count - 1, Math.max(0, ((trigger?.progress ?? 0) * total - ring) / per)), rest = now - scrolled;
        const moving = steps.move(dt, wanted, rest > 0.14), follow = 1 - Math.exp(-dt * 6);
        sway.x += (sway.toX - sway.x) * follow;
        sway.y += (sway.toY - sway.y) * follow;
        const drift = Math.abs(sway.toX - sway.x) + Math.abs(sway.toY - sway.y) > 0.002;
        const state = [steps.at.toFixed(4), show.fly.toFixed(4), sway.x.toFixed(3), sway.y.toFixed(3)].join();
        if (state !== drawn) place();
        drawn = state;
        return moving || drift || rest < 0.3;
      });

      timeline.to(show, { fly: 1, duration: gather }, rise).set({}, {}, total);
      timeline.fromTo(head, { opacity: 0, y: 22 }, { opacity: 1, y: 0, duration: 0.34, ease: "power2.out" }, rise + gather * 0.74);
      if (film) {
        const reel = { time: 0 }, onUpdate = () => film.show(reel.time), takeoff = burst * 0.45; // takeoff: icon đầu tiên rời màn hình
        timeline
          .to(reel, { time: FILM_FLOATING[0], duration: burst, onUpdate }, 0)
          .to(reel, { time: FILM_FLOATING[1], duration: hold, onUpdate }, burst)
          .to(reel, { time: FILM_END, duration: gather * 0.24, onUpdate }, rise + gather * 0.05)
          .to(filmTitle, { autoAlpha: 0, yPercent: -60, duration: 0.32, ease: "power1.in" }, takeoff)
          .fromTo(filmBox, { autoAlpha: 1 }, { autoAlpha: 0, duration: gather * 0.24, immediateRender: false }, rise + gather * 0.14);
        // Lúc khu này trồi lên từ dưới, cảnh nhích theo chậm hơn trang một chút cho có chiều sâu.
        gsap.fromTo(
          filmBox,
          { yPercent: -16, scale: 0.9 },
          { yPercent: 0, scale: 1, ease: "none", scrollTrigger: { trigger: pin, start: "top bottom", end: "top top", scrub: true } },
        );
        // Màn hình dọc hẹp: khi app bay ra thì tiến lại gần cho cảnh đầy màn hình hơn.
        if (mobile) timeline.fromTo(canvas, { scale: 1 }, { scale: CLOSER, duration: burst - takeoff, ease: "power1.inOut" }, takeoff);
      }

      goRef.current = (index, focus) => {
        if (!trigger) return;
        const next = Math.min(count - 1, Math.max(0, index)), top = trigger.start + ((trigger.end - trigger.start) * (ring + next * per)) / total;
        if (window.portfolioLenis) window.portfolioLenis.scrollTo(top, { duration: 1 });
        else window.scrollTo({ top, behavior: "smooth" });
        if (focus) cards[next].focus({ preventScroll: true });
      };

      const onScroll = () => {
        scrolled = performance.now() / 1000;
      };
      const onResize = () => {
        film?.resize();
        fit();
        scene.wake();
      };
      const onPointer = (event: PointerEvent) => {
        if (event.pointerType !== "mouse") return;
        sway.toX = event.clientX / window.innerWidth - 0.5;
        sway.toY = event.clientY / window.innerHeight - 0.5;
        scene.wake();
      };
      // Vuốt ngang trên vòng thẻ cũng sang thẻ kế.
      let from: { x: number; y: number } | null = null;
      const onTouch = (event: PointerEvent) => {
        from = event.pointerType === "touch" && active >= 0 ? { x: event.clientX, y: event.clientY } : null;
      };
      const onLift = (event: PointerEvent) => {
        if (!from) return;
        const across = event.clientX - from.x, down = event.clientY - from.y;
        from = null;
        if (Math.abs(across) < 42 || Math.abs(across) < Math.abs(down) * 1.4) return;
        const next = active - Math.sign(across);
        // Đợi sang khung hình sau: ngay sau đây touchend mới tới, và Lenis dừng mọi lần cuộn đang chạy khi nhận nó.
        requestAnimationFrame(() => goRef.current(next));
      };
      // Đi bằng phím Tab tới thẻ nào thì trang cuộn tới thẻ đó, kể cả lúc vòng chưa hiện. Rời cửa sổ rồi quay lại thì trình duyệt
      // tự trả tiêu điểm về thẻ cũ, lần đó không cuộn.
      let returning = false;
      const onFocus = ({ target }: FocusEvent) => {
        const index = cards.findIndex((card) => card === target);
        if (index >= 0 && !returning) goRef.current(index);
        returning = false;
      };
      const onBlur = () => {
        returning = !document.hasFocus();
      };
      cards.forEach((card, at) => (card.tabIndex = at ? -1 : 0));
      fit();
      place();
      const sized = new ResizeObserver(() => requestAnimationFrame(onResize));
      sized.observe(pin);
      window.addEventListener("scroll", onScroll, { passive: true });
      pin.addEventListener("pointermove", onPointer);
      pin.addEventListener("pointerdown", onTouch);
      pin.addEventListener("pointerup", onLift);
      pin.addEventListener("focusin", onFocus);
      pin.addEventListener("focusout", onBlur);
      scene.wake();

      return () => {
        nearby.disconnect();
        sized.disconnect();
        scene.stop();
        window.removeEventListener("scroll", onScroll);
        pin.removeEventListener("pointermove", onPointer);
        pin.removeEventListener("pointerdown", onTouch);
        pin.removeEventListener("pointerup", onLift);
        pin.removeEventListener("focusin", onFocus);
        pin.removeEventListener("focusout", onBlur);
        film?.dispose();
        goRef.current = () => undefined;
        activate(-1);
        filmBox.removeAttribute("data-ready");
        for (const name of ["data-film", "data-laid", "data-upright", "data-side", "data-foot"]) pin.removeAttribute(name);
        for (const card of cards) {
          card.removeAttribute("style");
          card.removeAttribute("tabindex");
        }
      };
    });

    // Pin của khu này được tạo trước pin của phần Dự án (phía trên) và các phần phía dưới
    // (ScrollChoreography chạy sau). Sắp lại theo vị trí trên trang rồi đo lại ở frame sau
    // để mọi pin-spacer được cộng đúng thứ tự.
    const frame = window.requestAnimationFrame(() => {
      ScrollTrigger.sort();
      ScrollTrigger.refresh();
    });

    return () => {
      window.cancelAnimationFrame(frame);
      media.revert();
    };
  }, [count, filmWorks]);

  const onKey = (event: KeyboardEvent, index: number) => {
    const next = { ArrowRight: index + 1, ArrowDown: index + 1, ArrowLeft: index - 1, ArrowUp: index - 1, Home: 0, End: count - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    goRef.current(next, true);
  };

  return (
    <section ref={sectionRef} className="published-apps" id="apps" aria-labelledby="published-apps-title">
      <div className="apps-pin" data-apps-pin>
        <div className="apps-film" data-apps-film aria-hidden="true">
          <p className="apps-film-title" data-film-title>{t("Một vài app", "A few apps")} <em>{t("trên", "on the")}<span> {t("Store", "store")}</span></em></p>
          <canvas />
        </div>

        <div className="orb">
          <div className="published-apps-head" data-apps-head>
            <h2 id="published-apps-title"><span>{t("Một vài", "A few")} </span><span>{t("dự án", "projects,")} </span><em><span>{t("đang chạy", "live today")}</span></em></h2>
            <p className="published-apps-summary">
              {whole(t(
                "Vài cái tên tiện kể ở đây. Những dự án còn lại, xin để dành khi gặp nhau.",
                "A few names we can share here. The rest are better told in person.",
              ))}
            </p>
          </div>

          <ul className="orb-list">
            {items.map((item, index) => {
              const face = faces[item.name];
              return (
                <li className="orb-item" data-orb-item data-name={item.name} key={item.name} style={{ "--tint": item.tint } as CSSProperties}>
                  <button className="orb-card" data-orb-card type="button" aria-label={item.name} onClick={() => goRef.current(index)} onKeyDown={(event) => onKey(event, index)}>
                    <span className="orb-face" data-tilt="8" data-plain={face ? undefined : ""}>
                      {face
                        // eslint-disable-next-line @next/next/no-img-element
                        ? <img src={face.photo[0]} srcSet={`${face.photo[0]} 576w, ${face.photo[1]} 960w`} sizes={PHOTO_SIZES} width={960} height={720} alt="" loading="lazy" decoding="async" />
                        : <Image src={item.icon} alt="" width={item.wide ? 960 : 256} height={item.wide ? 311 : 256} sizes="180px" data-wide={item.wide ? "" : undefined} />}
                    </span>
                  </button>
                  <div className="orb-info">
                    <h3>{whole(item.name)}</h3>
                    <p className="orb-by">{item.publisher}{item.badge && <span>{item.badge}</span>}</p>
                    <p className="orb-desc">{item.desc}</p>
                    <div className="orb-links">
                      {item.links.map((link) => (
                        <a key={link.href} href={link.href} target="_blank" rel="noopener noreferrer" aria-label={`${item.name} - ${link.label}`}>
                          {link.label} <ArrowUpRight size={14} aria-hidden="true" />
                        </a>
                      ))}
                      {item.links.length === 0 && <span className="orb-inside">{t("Công cụ nội bộ", "In-house tool")}</span>}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}
