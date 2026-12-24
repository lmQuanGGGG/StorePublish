"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowUpRight } from "lucide-react";
import BrandTable from "./brand/BrandTable";
import type { AiFilm, BrandWork, NewFilm } from "./data";
import NewFilms from "./newfilms/NewFilms";
import FilmReel from "./reel/FilmReel";

type Language = "vi" | "en";
type AiFilmsProps = { films: AiFilm[]; newFilms: NewFilm[]; posters: string[]; brands: BrandWork[]; language: Language; onQuote?: () => void };

const posterSrc = (code: string) => `/films/posters/${code}.jpg`;

// Khu Phim AI & thiết kế: cuộn phim nhựa chiếu phim (reel/), phim mới trong cảnh 3D (newfilms/), dải poster, bàn giấy in của các bộ nhận diện (brand/).
export default function AiFilms({ films, newFilms, posters, brands, language, onQuote }: AiFilmsProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const t = (vi: string, en: string) => (language === "vi" ? vi : en);

  // Dải poster trôi theo cuộn.
  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    gsap.registerPlugin(ScrollTrigger);
    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
      gsap.utils.toArray<HTMLElement>("[data-poster-row]", section).forEach((row, index) => {
        gsap.fromTo(
          row,
          { xPercent: index % 2 === 0 ? 0 : -30 },
          { xPercent: index % 2 === 0 ? -30 : 0, ease: "none", scrollTrigger: { trigger: section.querySelector("[data-poster-wall]"), start: "top bottom", end: "bottom top", scrub: 0.6 } },
        );
      });
    });
    // Các khu ghim phía trên (dự án, ứng dụng) có thể được tạo sau dải poster này: xếp lại thứ tự rồi tính lại vị trí.
    const frame = requestAnimationFrame(() => {
      ScrollTrigger.sort();
      ScrollTrigger.refresh();
    });
    return () => {
      cancelAnimationFrame(frame);
      media.revert();
    };
  }, []);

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

      <FilmReel films={films} language={language} />
      <NewFilms films={newFilms} language={language} />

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

      <BrandTable brands={brands} language={language} />
    </section>
  );
}
