'use client';

import { useEffect, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';

export default function BuzzLivePaymentReturn() {
  const [message, setMessage] = useState('Confirmation du paiement…');
  const [confirmed, setConfirmed] = useState(false);
  useEffect(() => {
    const sessionId = new URLSearchParams(location.search).get('session_id');
    let active = true;
    let attempts = 0;
    let timer;
    const confirm = async () => {
      if (!sessionId || !active) return;
      try {
        const response = await fetch('/api/blind-test/confirm?session_id=' + encodeURIComponent(sessionId), { cache: 'no-store' });
        if (response.ok && (await response.json()).paid) {
          if (!active) return;
          setConfirmed(true);
          setMessage('Ton salon est débloqué. Retourne à l’autre fenêtre BuzzLive.');
          timer = setTimeout(() => window.close(), 1600);
          return;
        }
      } catch {}
      attempts += 1;
      if (attempts >= 30) {
        setMessage('Le paiement est reçu, mais sa confirmation prend plus de temps. Garde cette fenêtre ouverte et réessaie.');
      } else if (active) timer = setTimeout(confirm, 1500);
    };
    confirm();
    return () => { active = false; clearTimeout(timer); };
  }, []);

  return (
    <main className="grid min-h-screen place-items-center bg-[#0f071e] p-5 text-white">
      <section className="w-full max-w-md rounded-3xl border border-white/10 bg-[#1a1025] p-8 text-center shadow-2xl">
        <CheckCircle2 className={`mx-auto mb-4 ${confirmed ? 'text-emerald-400' : 'text-[#D080A0]'}`} size={48} />
        <h1 className="text-2xl font-black">{confirmed ? 'Paiement confirmé' : 'Vérification du paiement'}</h1>
        <p className="mt-3 text-white/75">{message}</p>
        <button type="button" className="mt-6 rounded-xl bg-[#D080A0] px-6 py-3 font-bold text-white" onClick={() => confirmed ? window.close() : location.reload()}>
          {confirmed ? 'Fermer cette fenêtre' : 'Vérifier à nouveau'}
        </button>
      </section>
    </main>
  );
}
