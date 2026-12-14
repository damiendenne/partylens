"use client";

import { useEffect, useState } from "react";

export default function LyjyAd() {
  const [visibility, setVisibility] = useState('loading');

  useEffect(() => {
    try {
      setVisibility(localStorage.getItem('partylens_lyjy_ad_dismissed') === 'true' ? 'dismissed' : 'collapsed');
    } catch {
      setVisibility('collapsed');
    }
  }, []);

  const dismiss = () => {
    try { localStorage.setItem('partylens_lyjy_ad_dismissed', 'true'); } catch {}
    setVisibility('dismissed');
  };

  if (visibility === 'loading' || visibility === 'dismissed') return null;

  if (visibility === 'collapsed') {
    return (
      <button className="lyjy-ad-reopen" type="button" aria-label="Afficher la publicité LYJY Atelier Bijoux" onClick={() => setVisibility('open')}>
        LYJY
      </button>
    );
  }

  return (
    <aside className="lyjy-ad" aria-label="Publicité LYJY Atelier Bijoux">
      <button className="lyjy-ad-close" type="button" aria-label="Fermer la publicité" onClick={dismiss}>
        ×
      </button>
      <a href="https://www.lyjy.fr/boutique" target="_blank" rel="noopener noreferrer">
        <div className="lyjy-ad-inside">
          <img className="lyjy-ad-logo" src="https://www.lyjy.fr/logo.png" alt="LYJY Atelier Bijoux" />
          <div className="lyjy-ad-copy">
            <p className="lyjy-ad-kicker">✦ Créations artisanales faites avec passion</p>
            <h2 className="lyjy-ad-title">Des bijoux uniques pour vos moments précieux.</h2>
            <p className="lyjy-ad-services">Colliers · Bracelets · Bagues · Bijoux personnalisés</p>
          </div>
          <span className="lyjy-ad-button">Découvrir la collection →</span>
        </div>
      </a>
    </aside>
  );
}
