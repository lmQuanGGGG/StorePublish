"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import "./stage.css";
import { CAPTIONS, clamp01, seam, seg, SHOTS, smooth, type Span } from "./timeline";
import type { Opening, Sheet, Walk } from "./walk";

type HeroStageProps = {
  lang: "vi" | "en";
  /** Tiêu đề trang: nhìn thấy là biển chữ đèn trong cảnh (sign.ts), dòng này để máy đọc màn hình và máy tìm kiếm đọc. */
  title: [string, string];
  description: string;
  pricingLabel: string;
  calcLabel: string;
  /** Tiêu đề khu kế tiếp: nằm sẵn trên trang trắng trong tivi, máy quay tới gần thì lớn dần thành tiêu đề thật. */
  next: ReactNode;
};

/** Chữ hiện ở từng phòng, theo thứ tự đi qua. Tiêu đề tách đôi: mỗi nửa một dòng. */
const ROOMS = [
  { vi: ["Không gian", "làm việc"], en: ["Our", "workspace"], noteVi: "Cho những sản phẩm số chỉn chu", noteEn: "For polished digital products" },
  { vi: ["Thiết kế &", "phát triển"], en: ["Design &", "development"], noteVi: "Website, mobile app và hệ thống vận hành theo nhu cầu thực tế", noteEn: "Websites, mobile apps and operations systems built for real needs" },
  { vi: ["Kết nối &", "đồng hành"], en: ["Connect &", "collaborate"], noteVi: "Chuẩn bị hồ sơ, xử lý quy trình và hỗ trợ phát hành ứng dụng", noteEn: "Profile preparation, process support and app publishing assistance" },
  { vi: ["Tư vấn &", "chiến lược"], en: ["Consulting &", "strategy"], noteVi: "Tư vấn và triển khai AI để tối ưu quy trình doanh nghiệp", noteEn: "AI consulting and implementation to improve business workflows" },
];

/** Màn hình dọc: biển chữ xếp thành hai tầng, mô tả nằm dưới chân ảnh. Phải trùng với điều kiện trong stage.css. */
const PORTRAIT = "(max-aspect-ratio: 1/1)";
/** Hai tấm ảnh mở trang chứa phần nào của ảnh gốc: trái, trên, phải, dưới. */
const POSTER = { wide: [-520, 0, 1448, 1086], tall: [330, 150, 1216, 1086] };
/** Bao lâu thì đèn trong nhà rồi biển chữ sáng hết (giây). */
const LIGHTS = 2.3;

const FADE = 0.016;
const shown = (p: number, [from, to]: Span) => smooth(clamp01(Math.min(p - from, to - p) / FADE));

// Màn đầu trang: máy quay đi từ ngoài phố vào văn phòng, qua từng phòng rồi vào thẳng màn hình phòng họp.
// Khung hình đứng yên trong lúc cuộn, cuộn tới đâu máy quay đi tới đó. Chỉ vẽ khi có gì thay đổi, đứng yên thì máy nghỉ.
export default function HeroStage({ lang, title, description, pricingLabel, calcLabel, next }: HeroStageProps) {
  const rootRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const langRef = useRef(lang), setSignRef = useRef<() => void>(undefined);

  useEffect(() => {
    langRef.current = lang;
    setSignRef.current?.();
  }, [lang]);

  useEffect(() => {
    const root = rootRef.current, canvas = canvasRef.current, poster = root?.querySelector<HTMLElement>(".hero-stage-poster");
    if (!root || !canvas || !poster) return;
    const view = canvas.parentElement;
    if (!view) return;
    const page = document.documentElement;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const portrait = window.matchMedia(PORTRAIT);
    const captions = Array.from(root.querySelectorAll<HTMLElement>("[data-cap]")).map((element) => ({
      element,
      span: [Number(element.dataset.from), Number(element.dataset.to)] as Span,
    }));
    const white = root.querySelector<HTMLElement>("[data-white]");
    const shade = root.querySelector<HTMLElement>("[data-shade]");
    const foot = root.querySelector<HTMLElement>("[data-foot]");
    const sheetBox = root.querySelector<HTMLElement>("[data-sheet]");
    const sheetText = sheetBox?.firstElementChild as HTMLElement | null | undefined;
    const seams = Array.from(root.querySelectorAll<HTMLElement>("[data-seam]"));
    // Khung nhìn dính ngay dưới thanh menu.
    const bar = parseFloat(getComputedStyle(view).top) || 0;

    let stage: Walk | null = null;
    let frame = 0, last = 0, current = -1, target = 0, boot = 0, dirty = true, visible = true, gone = false;
    const pointer = { x: 0, y: 0 }, aim = { x: 0, y: 0 };

    const signName = () => `${langRef.current}${portrait.matches ? "-tall" : ""}` as const;
    /** Cảnh 3D mở màn trùng khít với tấm ảnh nền: đo thẳng chỗ tấm ảnh đang nằm. */
    const opening = (): Opening => {
      const [left, top, right] = portrait.matches ? POSTER.tall : POSTER.wide;
      const box = poster.getBoundingClientRect(), frame = view.getBoundingClientRect(), unit = box.width / (right - left);
      return { unit, x: box.left - frame.left - left * unit, y: box.top - frame.top - top * unit };
    };
    const fit = () => stage?.resize(view.clientWidth, view.clientHeight, opening());

    const measure = () => {
      if (still) return 0;
      const box = root.getBoundingClientRect();
      return clamp01((bar - box.top) / Math.max(1, box.height - view.offsetHeight));
    };
    /** Đặt chữ của khu kế tiếp lên đúng trang trắng trong tivi. Cảnh 3D chưa tải xong thì hiện dần giữa khung nhìn. */
    const paintSheet = (p: number, sheet: Sheet | null) => {
      const glare = smooth(seg(p, SHOTS.white));
      if (white) white.style.opacity = glare.toFixed(3);
      // Thanh menu tối theo cảnh đêm, sáng lại khi trang trắng đã phủ tới mép trên (stage.css).
      page.toggleAttribute("data-stage-light", !visible || (sheet ? sheet.edge < 0.004 : glare > 0.5));
      if (!sheetBox || !sheetText) return;
      sheetBox.style.visibility = sheet || glare > 0 ? "visible" : "hidden";
      sheetBox.style.opacity = sheet ? "1" : glare.toFixed(3);
      if (!sheet) {
        sheetBox.style.clipPath = sheetText.style.transform = "none";
        return;
      }
      const { clientWidth: w, clientHeight: h } = view;
      const inset = [sheet.edge * h, (1 - sheet.right) * w, (1 - sheet.bottom) * h, sheet.left * w].map((side) => `${Math.max(0, side).toFixed(1)}px`);
      const x = ((sheet.left + sheet.right) / 2 - 0.5) * w, y = ((sheet.top + sheet.bottom) / 2 - 0.5 + sheet.edge - sheet.top) * h;
      sheetBox.style.clipPath = `inset(${inset.join(" ")})`;
      sheetText.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) scale(${sheet.zoom.toFixed(4)})`;
    };
    const paintText = (p: number) => {
      let words = 0;
      for (const { element, span } of captions) {
        const alpha = still ? Number(span[0] < 0) : shown(p, span);
        if (span[0] > 0) words = Math.max(words, alpha);
        element.style.opacity = alpha.toFixed(3);
        element.style.visibility = alpha > 0 ? "visible" : "hidden";
        element.style.setProperty("--rise", (p < (span[0] + span[1]) / 2 ? 1 - alpha : alpha - 1).toFixed(3));
      }
      seams.forEach((element, index) => {
        const x = seam(p, SHOTS.wipes[index]);
        element.style.visibility = x > 1.1 || x < -0.1 ? "hidden" : "visible";
        element.style.transform = `translate3d(${(x * view.clientWidth).toFixed(1)}px, 0, 0) translateX(-50%)`;
      });
      // Nền tối dưới chữ chỉ đậm khi có chữ, còn lại để phòng sáng như ảnh.
      if (shade) shade.style.opacity = words.toFixed(3);
      if (foot) foot.style.opacity = (1 - smooth(seg(p, SHOTS.foot))).toFixed(3);
    };

    const tick = (now: number) => {
      frame = 0;
      if (gone || !visible) return;
      const gap = (now - last) / 1000 || 0.016, dt = Math.min(0.1, gap);
      last = now;
      const ease = 1 - Math.exp(-dt * 10);
      current = current < 0 || Math.abs(target - current) < 0.00015 ? target : current + (target - current) * ease;
      pointer.x += (aim.x - pointer.x) * ease * 0.6;
      pointer.y += (aim.y - pointer.y) * ease * 0.6;
      let sheet: Sheet | null = null;
      if (stage) {
        boot = still ? LIGHTS : Math.min(LIGHTS, boot + Math.min(0.4, gap));
        // Đèn văn phòng chớp hai nhịp rồi sáng hẳn, sau đó từng chữ trên biển bật lên nối nhau.
        const lamps = boot < 0.45 ? 0 : boot < 0.57 ? 0.55 : boot < 0.69 ? 0.12 : smooth(clamp01((boot - 0.69) / 0.81)) * 0.88 + 0.12;
        sheet = stage.render(current, lamps, clamp01((boot - 0.75) / (LIGHTS - 0.75)), pointer);
        dirty = false;
      }
      paintText(current);
      paintSheet(current, sheet);
      const moving = current !== target || Math.abs(aim.x - pointer.x) + Math.abs(aim.y - pointer.y) > 0.002 || (stage !== null && boot < LIGHTS) || dirty;
      if (moving && (stage || current !== target)) frame = requestAnimationFrame(tick);
    };
    const wake = () => {
      if (!frame && !gone) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    };
    const redraw = () => {
      dirty = true;
      wake();
    };
    const onScroll = () => {
      target = measure();
      wake();
    };
    const onPointer = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      aim.x = event.clientX / window.innerWidth - 0.5;
      aim.y = event.clientY / window.innerHeight - 0.5;
      if (visible) wake();
    };

    const giveUp = () => {
      // Máy không chạy được WebGL: thu màn đầu về một khung ảnh tĩnh, ảnh văn phòng hiện lại ở khu giới thiệu.
      root.dataset.flat = "";
      page.dataset.stage = "off";
      paintText(0);
      paintSheet(0, null);
      page.setAttribute("data-stage-light", "");
      stage = null;
      gone = true;
      ScrollTrigger.refresh();
    };

    const seen = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) onScroll();
      else page.setAttribute("data-stage-light", "");
    }, { rootMargin: "-48px 0px 0px" });
    seen.observe(root);
    const sized = new ResizeObserver(() => {
      fit();
      setSignRef.current?.();
      dirty = true;
      onScroll();
    });
    sized.observe(view);
    window.addEventListener("scroll", onScroll, { passive: true });
    if (finePointer && !still) window.addEventListener("pointermove", onPointer, { passive: true });
    onScroll();
    setSignRef.current = () => stage?.setSign(signName()).then(redraw, () => undefined);

    import("./walk")
      .then(({ createWalk }) => (gone ? null : createWalk({ canvas, sign: signName(), onAsset: redraw, onLost: giveUp })))
      .then((opened) => {
        if (!opened) return;
        if (gone) return opened.dispose();
        stage = opened;
        fit();
        setSignRef.current?.();
        root.dataset.ready = "";
        redraw();
      })
      .catch(giveUp);

    return () => {
      gone = true;
      setSignRef.current = undefined;
      cancelAnimationFrame(frame);
      seen.disconnect();
      sized.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pointermove", onPointer);
      stage?.dispose();
      delete page.dataset.stage;
      page.removeAttribute("data-stage-light");
    };
  }, []);

  const vi = lang === "vi";
  return (
    <section ref={rootRef} className="hero-stage">
      <div className="hero-stage-view">
        <h1 className="sr-only">{title[0]}. {title[1]}</h1>
        <picture>
          <source media={PORTRAIT} srcSet={`/walk/open-${lang}-tall.webp`} />
          <img className="hero-stage-poster" src={`/walk/open-${lang}.webp`} alt="" fetchPriority="high" />
        </picture>
        <canvas ref={canvasRef} className="hero-stage-canvas" aria-hidden="true" />
        {SHOTS.wipes.map(([from]) => <div className="hero-stage-seam" data-seam key={from} aria-hidden="true" />)}
        <div className="hero-stage-shade" data-shade aria-hidden="true" />
        <div className="hero-stage-foot" data-foot aria-hidden="true" />

        <div className="hero-stage-intro" data-cap data-from={CAPTIONS.intro[0]} data-to={CAPTIONS.intro[1]}>
          <p>{description}</p>
          <div className="hero-stage-actions">
            <a href="#packages" className="hero-stage-button hero-stage-button--main">{pricingLabel}</a>
            <a href="#calculator" className="hero-stage-button">{calcLabel} <ArrowRight size={16} aria-hidden="true" /></a>
          </div>
        </div>

        {ROOMS.map((room, index) => {
          const [first, second] = vi ? room.vi : room.en;
          return (
            <div className="hero-stage-cap" key={room.vi[0]} data-cap data-from={CAPTIONS.rooms[index][0]} data-to={CAPTIONS.rooms[index][1]}>
              <h2>{first} <em>{second}</em></h2>
              <p>{vi ? room.noteVi : room.noteEn}</p>
            </div>
          );
        })}
        <div className="hero-stage-white" data-white aria-hidden="true" />
        <div className="hero-stage-sheet" data-sheet>
          <div>{next}</div>
        </div>
      </div>
    </section>
  );
}
