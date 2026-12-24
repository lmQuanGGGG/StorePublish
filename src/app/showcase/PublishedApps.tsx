"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import Image from "next/image";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowUpRight } from "lucide-react";
import type { PublishedApp, PublishedWeb } from "./data";
import { createStoreFilm, FILM_END, FILM_FLOATING, prefersSmallFilm } from "./storeFilm";

type Language = "vi" | "en";
type PublishedAppsProps = { apps: PublishedApp[]; webs: PublishedWeb[]; language: Language };
type RingLink = { href: string; label: string };
type RingItem = { key: string; name: string; tint: string; publisher: string; desc: string; icon: string; badge?: string; links: RingLink[] };

function localize(value: string, language: Language) {
  const [vi, en] = value.split("|||");
  return language === "vi" ? vi : en || vi;
}

/** Độ "quay mặt về phía người xem" của thẻ thứ i khi vòng xoay `ringDeg` độ: 1 là chính diện, 0 là ngang hoặc phía sau. */
function facingOf(index: number, count: number, ringDeg: number) {
  const radians = ((index * 360) / count + ringDeg) * (Math.PI / 180);
  return Math.max(0, Math.cos(radians));
}

// Mở đầu: điện thoại quay lại, các app bay ra khỏi màn hình (storeFilm.ts), rồi tấm thẻ đầu tiên lớn lên từ đúng chỗ chiếc điện thoại.
// Vòng 3D: mọi app và web xếp quanh một hình trụ; khi cuộn, khu này được ghim lại và vòng quay
// gần đủ 360 độ để lần lượt đưa từng thẻ ra chính diện. Mỗi app một màu dịu, nền khu ngả nhẹ theo màu của thẻ ở giữa.
// GSAP chỉ điều khiển .apps-ring-tilt và .apps-ring; data-tilt (PointerDepth) nằm ở thẻ con nên không giẫm nhau.
export default function PublishedApps({ apps, webs, language }: PublishedAppsProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const [filmWorks, setFilmWorks] = useState(true); // không tải được ảnh thì bỏ đoạn điện thoại, vào thẳng vòng ứng dụng
  const t = (vi: string, en: string) => (language === "vi" ? vi : en);

  const items: RingItem[] = [
    ...apps.map((app) => ({
      key: app.name,
      name: app.name,
      tint: app.tint,
      publisher: app.publisher,
      desc: localize(app.desc, language),
      icon: app.icon,
      badge: app.badge,
      links: [
        ...(app.appStore ? [{ href: app.appStore, label: "App Store" }] : []),
        ...(app.googlePlay ? [{ href: app.googlePlay, label: "Google Play" }] : []),
        ...(app.web ? [{ href: app.web, label: "Website" }] : []),
      ],
    })),
    ...webs.map((web) => ({
      key: web.name,
      name: web.name,
      tint: web.tint,
      publisher: web.publisher,
      desc: localize(web.desc, language),
      icon: web.icon,
      badge: web.badge,
      links: web.url ? [{ href: web.url, label: t("Mở website", "Visit site") }] : [],
    })),
  ];
  const count = items.length;
  const onAppStore = apps.filter((app) => app.appStore).length;
  const onPlay = apps.filter((app) => app.googlePlay).length;

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    gsap.registerPlugin(ScrollTrigger);

    const pin = section.querySelector<HTMLElement>("[data-apps-pin]");
    const tilt = section.querySelector<HTMLElement>("[data-apps-tilt]");
    const ring = section.querySelector<HTMLElement>("[data-apps-ring]");
    const cards = Array.from(section.querySelectorAll<HTMLElement>("[data-ring-item]"));
    const counter = section.querySelector<HTMLElement>("[data-ring-counter]");
    const activeName = section.querySelector<HTMLElement>("[data-ring-name]");
    const progress = section.querySelector<HTMLElement>("[data-ring-progress]");
    const head = section.querySelector<HTMLElement>("[data-apps-head]");
    const hud = section.querySelector<HTMLElement>("[data-apps-hud]");
    const stage = section.querySelector<HTMLElement>("[data-apps-stage]");
    const filmBox = section.querySelector<HTMLElement>("[data-apps-film]");
    const filmTitle = section.querySelector<HTMLElement>("[data-film-title]");
    const canvas = filmBox?.querySelector("canvas");
    if (!pin || !tilt || !ring || !head || !hud || !stage || !filmBox || !filmTitle || !canvas || cards.length === 0) return;

    let activeIndex = -1;
    const paint = () => {
      const ringDeg = Number(gsap.getProperty(ring, "rotationY")) || 0;
      let best = 0;
      let bestFacing = -1;
      cards.forEach((card, index) => {
        const facing = facingOf(index, cards.length, ringDeg);
        card.style.setProperty("--facing", facing.toFixed(3));
        card.toggleAttribute("inert", facing < 0.55);
        if (facing > bestFacing) {
          bestFacing = facing;
          best = index;
        }
      });
      if (best === activeIndex) return;
      const { name = "", tint = "" } = cards[best].dataset;
      pin.style.setProperty("--tint", tint);
      cards[activeIndex]?.removeAttribute("data-active");
      cards[best].setAttribute("data-active", "");
      activeIndex = best;
      if (counter) counter.textContent = `${String(best + 1).padStart(2, "0")} / ${String(cards.length).padStart(2, "0")}`;
      if (activeName) activeName.textContent = name;
    };

    const media = gsap.matchMedia();
    media.add({ mobile: "(max-width: 700px)", motion: "(prefers-reduced-motion: no-preference)" }, (context) => {
      if (!context.conditions?.motion) return;
      const mobile = Boolean(context.conditions.mobile);
      const step = 360 / cards.length;

      // Thời gian của timeline tính bằng số màn hình đã cuộn: đoạn điện thoại trước, vòng ứng dụng sau.
      // Đoạn điện thoại có ba nhịp: quay lại rồi app bay ra, dừng một chút khi các icon đang lơ lửng, rồi icon tan đi.
      const [burst, hold, leave] = !filmWorks ? [0, 0, 0] : mobile ? [1.35, 0.25, 0.6] : [1.75, 0.35, 0.75];
      const intro = burst + hold + leave;
      const turn = cards.length * (mobile ? 0.34 : 0.3);
      const handover = Math.max(0, intro - 0.55); // lúc các thẻ bắt đầu mở ra từ màn hình điện thoại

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
      const onResize = () => film?.resize();
      window.addEventListener("resize", onResize);

      // onUpdate đặt ở timeline (chạy theo từng khung của scrub) chứ không ở ScrollTrigger,
      // để thẻ được làm nổi luôn khớp với góc vòng đang hiển thị.
      const timeline = gsap.timeline({
        defaults: { ease: "none" },
        onUpdate: () => {
          const time = timeline.time();
          paint();
          if (progress) progress.style.transform = `scaleX(${Math.min(1, Math.max(0, (time - intro) / turn)).toFixed(4)})`;
          // Nền chỉ ngả màu khi vòng ứng dụng đang được ghim, để hai đầu liền với khu trên, khu dưới và nền của đoạn điện thoại.
          pin.toggleAttribute("data-live", Boolean(timeline.scrollTrigger?.isActive) && time > intro);
        },
        scrollTrigger: {
          trigger: pin,
          start: "top top",
          end: () => `+=${window.innerHeight * (intro + turn)}`,
          pin: true,
          scrub: 0.9,
          invalidateOnRefresh: true,
          onToggle: (self) => { if (!self.isActive) pin.removeAttribute("data-live"); },
        },
      });

      if (film) {
        const reel = { time: 0 };
        const onUpdate = () => film.show(reel.time);
        const takeoff = burst * 0.45; // icon đầu tiên rời màn hình
        timeline
          .to(reel, { time: FILM_FLOATING[0], duration: burst, onUpdate }, 0)
          .to(reel, { time: FILM_FLOATING[1], duration: hold, onUpdate }, burst)
          .to(reel, { time: FILM_END, duration: leave, onUpdate }, burst + hold)
          .to(filmTitle, { autoAlpha: 0, yPercent: -60, duration: 0.32, ease: "power1.in" }, takeoff)
          .fromTo(stage, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.05 }, handover)
          .fromTo(filmBox, { autoAlpha: 1 }, { autoAlpha: 0, duration: 0.24, immediateRender: false }, handover + 0.3)
          .fromTo([head, hud], { opacity: 0, y: 26 }, { opacity: 1, y: 0, duration: 0.3, ease: "power2.out" }, handover + 0.42);
        // Lúc khu này trồi lên từ dưới, cảnh nhích theo chậm hơn trang một chút cho có chiều sâu.
        gsap.fromTo(
          filmBox,
          { yPercent: -16, scale: 0.9 },
          { yPercent: 0, scale: 1, ease: "none", scrollTrigger: { trigger: pin, start: "top bottom", end: "top top", scrub: true } },
        );
        // Màn hình dọc hẹp: khi app bay ra thì tiến lại gần cho cảnh đầy màn hình hơn.
        if (mobile) timeline.fromTo(canvas, { scale: 1 }, { scale: 1.32, duration: burst - takeoff, ease: "power1.inOut" }, takeoff);
      }
      // Trục nghiêng nằm ngay ở thẻ trước mặt (xem .apps-ring-tilt) nên vòng ngả ra sau mà thẻ giữa vẫn đứng yên một chỗ.
      timeline
        .fromTo(
          tilt,
          film ? { rotationX: 0, scale: 0.2, y: () => -0.07 * window.innerHeight } : { rotationX: -17, scale: 0.84, y: mobile ? 40 : 70 },
          { rotationX: -6, scale: 1, y: 0, duration: film ? 0.62 : 0.75, ease: film ? "power2.inOut" : "power2.out" },
          handover,
        )
        .fromTo(ring, { rotationY: step * 0.12 }, { rotationY: -(360 - step), duration: turn - 0.14 }, intro + 0.14);

      paint();
      return () => {
        nearby.disconnect();
        window.removeEventListener("resize", onResize);
        film?.dispose();
        filmBox.removeAttribute("data-ready");
        pin.removeAttribute("data-film");
        cards.forEach((card) => card.removeAttribute("inert"));
        pin.removeAttribute("data-live");
        cards[activeIndex]?.removeAttribute("data-active");
        activeIndex = -1;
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

  return (
    <section ref={sectionRef} className="published-apps" id="apps" aria-labelledby="published-apps-title">
      <div className="apps-pin" data-apps-pin style={{ "--tint": items[0]?.tint } as CSSProperties}>
        <div className="apps-film" data-apps-film aria-hidden="true">
          <p className="apps-film-title" data-film-title>{t("Đang chạy", "Live on")} <em>{t("trên", "the")}<span> {t("Store", "stores")}</span></em></p>
          <canvas />
        </div>

        <div className="published-apps-head" data-apps-head>
          <h2 id="published-apps-title">{t("Đang chạy", "Live on")} <em>{t("trên Store", "the stores")}</em></h2>
          <p className="published-apps-summary">
            {t(
              `${onAppStore} ứng dụng trên App Store, ${onPlay} trên Google Play và ${webs.length} sản phẩm web, công cụ`,
              `${onAppStore} apps on the App Store, ${onPlay} on Google Play and ${webs.length} web products and tools`,
            )}
          </p>
        </div>

        <div className="apps-ring-stage" data-apps-stage style={{ "--n": count } as CSSProperties}>
          <div className="apps-ring-tilt" data-apps-tilt>
            <div className="apps-ring-offset">
              <div className="apps-ring" data-apps-ring>
                {items.map((item, index) => (
                  <div
                    className="apps-ring-item"
                    data-ring-item
                    data-name={item.name}
                    data-tint={item.tint}
                    key={item.key}
                    style={{ "--i": index, "--tint": item.tint, "--facing": facingOf(index, count, 0).toFixed(3) } as CSSProperties}
                  >
                    <article className="published-app" data-tilt="7">
                      {item.badge && <span className="published-app-badge">{item.badge}</span>}
                      <div className="published-app-art">
                        <Image className="published-app-icon" src={item.icon} alt={`${item.name} logo`} width={256} height={256} sizes="160px" />
                      </div>
                      <h3>{item.name}</h3>
                      <p className="published-app-desc">{item.desc}</p>
                      <div className="published-app-links">
                        {item.links.length > 0 ? (
                          item.links.map((link) => (
                            <a key={link.href} href={link.href} target="_blank" rel="noopener noreferrer" aria-label={`${item.name} - ${link.label}`}>
                              {link.label} <ArrowUpRight size={14} aria-hidden="true" />
                            </a>
                          ))
                        ) : (
                          <span className="published-app-internal">{t("Công cụ nội bộ", "In-house tool")}</span>
                        )}
                      </div>
                    </article>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="apps-ring-hud" data-apps-hud aria-hidden="true">
          <span data-ring-counter>{`01 / ${String(count).padStart(2, "0")}`}</span>
          <span className="apps-ring-track"><i data-ring-progress /></span>
          <strong data-ring-name>{items[0]?.name}</strong>
        </div>
      </div>
    </section>
  );
}
