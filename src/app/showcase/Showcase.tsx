"use client";

import "./showcase.css";
import PublishedApps from "./PublishedApps";
import AiFilms from "./AiFilms";
import PointerDepth from "./PointerDepth";
import { aiFilms, brandWorks, filmPosters, newFilms, publishedApps, publishedWebs } from "./data";

// Hai khu lấy nguyên từ portfolio: vòng 3D các app/web đã phát hành và AI Film Studio.
export default function Showcase({ lang, onQuoteFilm }: { lang: "vi" | "en"; onQuoteFilm: () => void }) {
  return (
    <div className="portfolio-showcase" id="projects">
      <PublishedApps apps={publishedApps} webs={publishedWebs} language={lang} />
      <AiFilms films={aiFilms} posters={filmPosters} newFilms={newFilms} brands={brandWorks} language={lang} onQuote={onQuoteFilm} />
      <PointerDepth />
    </div>
  );
}
