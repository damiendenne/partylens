"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Star, ExternalLink, Loader2 } from "lucide-react";

const GOOGLE_REVIEWS_URL = "https://g.page/r/Cb87GtRdn0tqEBM";
const GOOGLE_WRITE_REVIEW_URL = `${GOOGLE_REVIEWS_URL}/review`;

function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" className="h-7 w-7" aria-hidden="true">
      <path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.8 6.1-15z" />
      <path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.9l-6.6-5.1c-1.8 1.2-4.1 1.9-6.9 1.9-5.3 0-9.8-3.6-11.4-8.4H5.8v5.3C9.2 39.5 16 44 24 44z" />
      <path fill="#FBBC05" d="M12.6 27.5a12.1 12.1 0 0 1 0-7.7v-5.3H5.8a20 20 0 0 0 0 18.3z" />
      <path fill="#EA4335" d="M24 11.4c3 0 5.7 1 7.8 3.1l5.8-5.8C34.1 5.3 29.5 3.4 24 3.4 16 3.4 9.2 7.9 5.8 14.5l6.8 5.3c1.6-4.8 6.1-8.4 11.4-8.4z" />
    </svg>
  );
}

export function GoogleReviewsSection({ darkMode = false, compact = false }) {
  const [data, setData] = useState(null);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/google-reviews", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Google reviews unavailable");
        return response.json();
      })
      .then((result) => { if (active) setData(result); })
      .catch(() => { if (active) setLoadError(true); });
    return () => { active = false; };
  }, []);

  const panel = darkMode ? "border-white/10 bg-[#170c2c]/85 text-white" : "border-slate-200 bg-white text-slate-900";
  const reviewCard = darkMode ? "border-white/10 bg-white/[0.03]" : "border-slate-200 bg-slate-50";
  const reviews = data?.reviews?.slice(0, compact ? 3 : 5) || [];

  return (
    <section className={`w-full rounded-3xl border p-6 shadow-lg md:p-8 ${panel}`} aria-labelledby={compact ? "google-reviews-home-title" : "google-reviews-title"}>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-slate-200 bg-white shadow-sm"><GoogleMark /></span>
          <div>
            <h2 id={compact ? "google-reviews-home-title" : "google-reviews-title"} className="text-lg font-black">Avis Google PartyLens</h2>
            {data?.rating != null ? (
              <p className="mt-1 flex flex-wrap items-center gap-2 text-sm">
                <span className="font-black">{Number(data.rating).toFixed(1)} / 5</span>
                <span className="flex text-[#F4B400]" aria-label={`${data.rating} sur 5 étoiles`}>
                  {Array.from({ length: 5 }, (_, i) => <Star key={i} size={15} fill={i < Math.round(data.rating) ? "currentColor" : "none"} />)}
                </span>
                <span className={darkMode ? "text-slate-300" : "text-slate-600"}>({data.reviewCount} avis)</span>
              </p>
            ) : <p className={`mt-1 text-sm ${darkMode ? "text-slate-300" : "text-slate-600"}`}>Les témoignages de nos clients</p>}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={data?.googleMapsUri || GOOGLE_REVIEWS_URL} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-xl border border-[#D080A0] px-4 py-2.5 text-xs font-bold text-[#A04070] hover:bg-[#D080A0]/10">
            Voir sur Google <ExternalLink size={14} />
          </a>
          <a href={GOOGLE_WRITE_REVIEW_URL} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-xl bg-[#D080A0] px-4 py-2.5 text-xs font-bold text-white hover:brightness-105">
            Laisser un avis <ExternalLink size={14} />
          </a>
        </div>
      </div>

      {loadError ? (
        <p className={`rounded-2xl border p-5 text-sm ${reviewCard}`}>Les avis Google sont momentanément indisponibles. Vous pouvez les consulter directement sur Google.</p>
      ) : !data ? (
        <div className={`flex items-center justify-center gap-2 rounded-2xl border p-5 text-sm ${reviewCard}`}><Loader2 className="animate-spin" size={17} /> Chargement des avis Google…</div>
      ) : !data.configured ? (
        <p className={`rounded-2xl border p-5 text-sm ${reviewCard}`}>La connexion à la fiche Google est en cours de configuration. Les avis sont consultables sur Google en attendant.</p>
      ) : reviews.length ? (
        <div className={`grid grid-cols-1 gap-4 ${compact ? "md:grid-cols-3" : "md:grid-cols-2"}`}>
          {reviews.map((review, index) => (
            <article key={`${review.authorName}-${index}`} className={`rounded-2xl border p-5 ${reviewCard}`}>
              <div className="mb-3 flex items-start justify-between gap-3">
                <div>
                  {review.authorUri ? <a href={review.authorUri} target="_blank" rel="noopener noreferrer" className="font-bold hover:underline">{review.authorName}</a> : <p className="font-bold">{review.authorName}</p>}
                  {review.relativeTime && <p className={`mt-1 text-xs ${darkMode ? "text-slate-400" : "text-slate-500"}`}>{review.relativeTime}</p>}
                </div>
                <span className="flex shrink-0 text-[#F4B400]" aria-label={`${review.rating} sur 5 étoiles`}>
                  {Array.from({ length: 5 }, (_, i) => <Star key={i} size={14} fill={i < review.rating ? "currentColor" : "none"} />)}
                </span>
              </div>
              {review.text && <p className={`whitespace-pre-line text-sm leading-6 ${darkMode ? "text-slate-200" : "text-slate-700"}`}>{review.text}</p>}
            </article>
          ))}
        </div>
      ) : (
        <p className={`rounded-2xl border p-5 text-sm ${reviewCard}`}>Aucun avis textuel Google n’est encore disponible.</p>
      )}

      <div className="mt-4 flex items-center justify-between gap-3 text-xs">
        <span className={darkMode ? "text-slate-400" : "text-slate-500"}>Avis et note fournis par Google Maps.</span>
        {compact && <Link href="/avis" className="font-bold text-[#A04070] hover:underline">Tous nos avis →</Link>}
      </div>
    </section>
  );
}
