"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

export default function CheckoutReceipt({ user, sessionId, kind }) {
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!user || !sessionId) return;
    const controller = new AbortController();
    let timer;
    let tries = 0;
    const finish = (receipt) => {
      if (controller.signal.aborted) return;
      clearTimeout(deadline);
      setResult({ ...receipt, uid: user.uid, sessionId });
      if (receipt.state === 'confirmed') {
        const url = new URL(location.href);
        for (const key of ['payment', 'date', 'session_id', 'success']) url.searchParams.delete(key);
        window.history.replaceState(window.history.state, '', url.href);
      }
    };
    async function check() {
      try {
        const token = await user.getIdToken();
        const response = await fetch('/api/checkout/status', {
          method: 'POST', signal: controller.signal,
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
          body: JSON.stringify({ sessionId, kind }),
        });
        if (response.status === 200) return finish(await response.json());
        if (response.status !== 202 && response.status < 500) return finish({ state: 'unverified' });
      } catch {
        if (controller.signal.aborted) return;
      }
      if (controller.signal.aborted) return;
      if (++tries < 8) timer = setTimeout(check, 3000);
      else finish({ state: 'unverified' });
    }
    const deadline = setTimeout(() => {
      finish({ state: 'unverified' });
      controller.abort();
      clearTimeout(timer);
    }, 35000);
    check();
    return () => { controller.abort(); clearTimeout(timer); clearTimeout(deadline); };
  }, [user, sessionId, kind, attempt]);

  const receipt = result?.uid === user?.uid && result?.sessionId === sessionId ? result : null;
  let content = 'Vérification de ta commande en cours…';
  if (!sessionId) content = 'Référence de paiement manquante. Vérifie ton e-mail de confirmation avant de payer à nouveau.';
  else if (!user) content = <>Connecte-toi au compte utilisé pour ta commande. <Link className="underline" href={'/login?redirect=' + encodeURIComponent(location.pathname + location.search)}>Se connecter</Link></>;
  else if (receipt?.state === 'unverified') content = <>
    Confirmation en attente. Vérifie tes e-mails avant de payer à nouveau.{' '}
    <button className="font-bold underline" onClick={() => { setResult(null); setAttempt(n => n + 1); }}>Vérifier à nouveau</button>
  </>;
  else if (receipt?.state === 'cancelled') content = 'Cette réservation a été annulée. Contacte PartyLens si tu as besoin d’aide.';
  else if (receipt?.kind === 'rental') content = <>
    <h2 className="text-2xl font-black">Location confirmée</h2>
    <p className="mt-3">Livraison le {receipt.date.split('-').reverse().join('/')} à {receipt.deliveryTime}, retrait le lendemain à {receipt.pickupTime}.</p>
    <p>{receipt.depositPaymentMethod === 'cheque' ? 'Caution par chèque à la livraison.' : 'Caution par carte.'}</p>
  </>;
  else if (receipt?.kind === 'usb') content = 'Ta commande de clé USB est confirmée.';
  else if (receipt?.kind === 'plan') content = 'Ton forfait PartyLens est activé. Merci pour ta confiance !';
  return <section role="status" className="mx-auto my-6 max-w-2xl rounded-3xl border border-[#D080A0]/50 bg-[#D080A0]/10 p-6 text-center">{content}</section>;
}
