"use client";

import "./showcase.css";
import PublishedApps from "./PublishedApps";
import AiFilms from "./AiFilms";
import MotionFilms from "./motion/MotionFilms";
import PointerDepth from "./PointerDepth";
import { aiFilms, brandWorks, filmPosters, newFilms, publishedApps, publishedWebs } from "./data";

// Vòng 3D các app/web đã phát hành, AI Film Studio (hai khu lấy từ portfolio) và video motion graphic.
export default function Showcase({ lang, onQuoteFilm }: { lang: "vi" | "en"; onQuoteFilm: () => void }) {
  return (
    <div className="portfolio-showcase" id="projects">
      <PublishedApps apps={publishedApps} webs={publishedWebs} language={lang} />
      <AiFilms films={aiFilms} posters={filmPosters} newFilms={newFilms} brands={brandWorks} language={lang} onQuote={onQuoteFilm} />
      <MotionFilms language={lang} />
      <PointerDepth />
    </div>
  );
}
