'use client';

import { useEffect, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { noteHostRoomPaid } from '../../blind-test/game';

export default function BuzzLivePaymentReturn() {
  const [message, setMessage] = useState('Confirmation du paiement…');
  const [confirmed, setConfirmed] = useState(false);
  const [openedFromSalon, setOpenedFromSalon] = useState(false);
  useEffect(() => {
    setOpenedFromSalon(Boolean(window.opener && !window.opener.closed));
    const sessionId = new URLSearchParams(location.search).get('session_id');
    if (!sessionId) {
      setMessage('Référence de paiement manquante. Retourne dans ton salon pour vérifier son état.');
      return;
    }
    let active = true;
    let attempts = 0;
    let timer;
    const confirm = async () => {
      if (!active) return;
      try {
        const response = await fetch('/api/blind-test/confirm?session_id=' + encodeURIComponent(sessionId), { cache: 'no-store' });
        const result = await response.json().catch(() => ({}));
        if (!active) return;
        if (response.status === 400) {
          setMessage(result.error || 'Référence de paiement invalide.');
          return;
        }
        if (response.ok && result.paid) {
          noteHostRoomPaid(result.roomId, result.paidAtMs);
          setConfirmed(true);
          setMessage('Ton salon est débloqué. Retourne dans le salon déjà ouvert, ou reprends-le depuis BuzzLive sur ce navigateur.');
          return;
        }
      } catch {}
      attempts += 1;
      if (!active) return;
      if (attempts >= 10) {
        setMessage('Paiement non confirmé pour le moment. Vérifie à nouveau avant de tenter un autre paiement.');
      } else timer = setTimeout(confirm, 6000);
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
        {confirmed ? <button type="button" className="mt-6 rounded-xl bg-[#D080A0] px-6 py-3 font-bold text-white" onClick={() => window.opener && !window.opener.closed ? window.close() : location.assign('/buzzlive?resume=1')}>
          {openedFromSalon ? 'Retourner au salon ouvert' : 'Ouvrir mon salon BuzzLive'}
        </button>
          : <button type="button" className="mt-6 rounded-xl bg-[#D080A0] px-6 py-3 font-bold text-white" onClick={() => location.reload()}>Vérifier à nouveau</button>}
      </section>
    </main>
  );
}
