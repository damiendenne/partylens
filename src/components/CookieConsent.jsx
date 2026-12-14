"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { GoogleAnalytics } from "@next/third-parties/google";

const CONSENT_KEY = "partylens_cookie_consent";

export default function CookieConsent() {
  const [consent, setConsent] = useState(null);
  const [showChoices, setShowChoices] = useState(false);

  useEffect(() => {
    try { setConsent(localStorage.getItem(CONSENT_KEY)); } catch { setConsent(null); }
  }, []);

  const saveConsent = (value) => {
    try { localStorage.setItem(CONSENT_KEY, value); } catch { /* Choix limité à cette page. */ }
    document.cookie = `${CONSENT_KEY}=${value}; path=/; max-age=31536000; SameSite=Lax`;
    setConsent(value);
    setShowChoices(false);
  };

  return (
    <>
      {consent === "accepted" && <GoogleAnalytics gaId="G-F8PMJ8TNJF" />}
      {consent === null && <div className="fixed inset-x-4 bottom-4 z-[10000] mx-auto max-w-2xl rounded-2xl border border-[#D080A0]/40 bg-white/5 p-5 text-white shadow-2xl backdrop-blur-xl" role="dialog" aria-label="Gestion des cookies">
        <p className="text-sm font-black">Votre confidentialité compte</p>
        <p className="mt-2 text-xs leading-relaxed text-white/75">PartyLens utilise des cookies nécessaires au fonctionnement du site. Avec votre accord, nous utilisons aussi Google Analytics pour améliorer le site.</p>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => saveConsent("accepted")} className="rounded-xl bg-[#D080A0] px-4 py-2 text-xs font-black text-white">Accepter</button>
          <button type="button" onClick={() => saveConsent("refused")} className="rounded-xl border border-white/20 px-4 py-2 text-xs font-black text-white/85">Refuser</button>
          <button type="button" onClick={() => setShowChoices(!showChoices)} className="rounded-xl px-4 py-2 text-xs font-bold text-[#F0A0C0]">Personnaliser</button>
          <Link href="/legal?tab=privacy" className="ml-auto text-[11px] text-white/60 underline">Politique de confidentialité</Link>
        </div>
        {showChoices && <p className="mt-3 rounded-xl border border-white/10 bg-white/5 p-3 text-[11px] text-white/70">Les cookies nécessaires restent actifs. Tu peux refuser les cookies statistiques en choisissant « Refuser ».</p>}
      </div>}
    </>
  );
}
