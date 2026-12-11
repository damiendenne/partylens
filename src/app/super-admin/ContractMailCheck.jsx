"use client";

import { useState } from "react";
import { auth } from "@/lib/firebase";

const results = {
  ok: "OVH accepte la connexion. La réception des codes reste à vérifier dans la boîte du destinataire.",
  auth: "OVH refuse la connexion. Vérifie l’adresse complète et le mot de passe de la boîte Zimbra dans Vercel, puis redéploie.",
  missing: "Les identifiants OVH de PartyLens sont incomplets ou incorrects dans ce déploiement.",
  unavailable: "Connexion au serveur OVH impossible pour le moment. Réessaie plus tard.",
};

export default function ContractMailCheck() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function check() {
    setBusy(true);
    setMessage("");
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) return setMessage("Reconnecte-toi au compte administrateur.");
      const res = await fetch("/api/admin/contract-mail", {
        method: "POST", headers: {Authorization: "Bearer " + token},
      });
      if (res.status === 401) return setMessage("Reconnecte-toi au compte administrateur.");
      if (res.status === 429) return setMessage("Attends une minute avant de relancer le contrôle.");
      if (!res.ok) throw new Error();
      const {status} = await res.json();
      setMessage(results[status] || results.unavailable);
    } catch {
      setMessage("Contrôle indisponible. Réessaie dans quelques instants.");
    } finally { setBusy(false); }
  }
  return <section className="mt-8 border-t border-current/20 pt-6">
    <h3 className="font-bold">Codes de signature du photobooth</h3>
    <p className="my-3 text-sm">Teste la connexion au serveur d’envoi OVH sans envoyer d’e-mail.</p>
    <button type="button" className="rounded-xl border border-[#D080A0] px-5 py-3 font-bold disabled:opacity-60"
      disabled={busy} onClick={check}>{busy ? "Vérification…" : "Vérifier la connexion OVH"}</button>
    <p role="status" className="mt-3 text-sm">{message}</p>
  </section>;
}
