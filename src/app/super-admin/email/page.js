"use client";

import { hasAdminAccess } from '@/lib/access.mjs';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { onAuthStateChanged } from "firebase/auth";
import { auth } from '@/lib/firebase';

export const dynamic = 'force-dynamic';
const params = { get: (key) => typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get(key) };

const promoText = (code) => `Bonjour,\n\nBienvenue chez PartyLens ! Merci d’avoir utilisé notre service. Nous avons le plaisir de vous compter parmi nos clients fidèles et de vous offrir un code promo pour votre première soirée créée sur https://www.partylens.fr.\n\nVotre code promo :\n${code || '[VOTRE CODE PROMO]'}\n\nÀ saisir lors du paiement sécurisé Stripe.\n\nDécouvrez PartyLens : https://www.partylens.fr\n\nVotre avis nous intéresse ! Partagez votre expérience : https://g.page/r/Cb87GtRdn0tqEBM/review\n\nJe reste à votre disposition pour toute question.\n\nDamien\nVotre conseiller PartyLens`;

export default function AdminEmailPage() {
  const router = useRouter(); const [to, setTo] = useState(''); const [promo, setPromo] = useState(false);
  useEffect(() => { const p = new URLSearchParams(window.location.search); setTo(p.get('to') || ''); setPromo(p.get('promo') === '1'); }, []);
  const [subject, setSubject] = useState('');
  const [code, setCode] = useState('');
  const [message, setMessage] = useState('');
  useEffect(() => { if (promo) { setSubject('Bienvenue chez PartyLens — votre offre privilégiée'); setMessage(promoText('')); } }, [promo]);
  const [status, setStatus] = useState('');
  const [allowed, setAllowed] = useState(false);
  useEffect(() => onAuthStateChanged(auth, async user => {
    const allowed = await hasAdminAccess(user);
    if (auth.currentUser !== user) return;
    if (allowed) {
      setAllowed(true);
    } else {
      setAllowed(false);
      router.replace('/super-admin');
    }
  }), [router]);
  if (!allowed) return <main className="p-8" role="status">Vérification de la session…</main>;
  const send = async (e) => { e.preventDefault(); if (status === 'Envoi...') return; setStatus('Envoi...'); try { const token = await auth.currentUser.getIdToken(); const r = await fetch('/api/admin/send-email', { method:'POST', headers:{'Content-Type':'application/json',Authorization:`Bearer ${token}`}, body:JSON.stringify({ recipients:[to], subject, message }) }); const d=await r.json(); if(!r.ok) throw new Error(d.error); setStatus('E-mail envoyé avec succès.'); } catch(err) { setStatus(`Erreur : ${err.message}`); } };
  return <main className="min-h-screen bg-[#0f071e] text-white p-6 md:p-12"><div className="max-w-4xl mx-auto"><button onClick={() => router.push('/super-admin')} className="mb-8 opacity-70">← Retour à la console</button><div className="rounded-3xl border border-white/20 bg-white/5 p-8"><h1 className="text-3xl font-black uppercase mb-2">Messagerie PartyLens</h1><p className="text-[#D080A0] mb-8">Conversation avec <strong>{to}</strong></p><div className="min-h-32 rounded-2xl bg-black/20 border border-white/10 p-6 mb-6 text-sm whitespace-pre-wrap opacity-80">{message || 'Votre conversation apparaîtra ici.'}</div><form onSubmit={send} className="grid gap-4"><input value={subject} onChange={e=>setSubject(e.target.value)} placeholder="Objet" required className="rounded-xl px-4 py-3 text-slate-900 bg-white" />{promo && <input value={code} onChange={e=>{setCode(e.target.value);setMessage(promoText(e.target.value));}} placeholder="Code promo à afficher" className="rounded-xl px-4 py-3 text-slate-900 bg-white" />}<textarea aria-label="Message" value={message} onChange={e=>setMessage(e.target.value)} rows={12} required className="rounded-xl px-4 py-3 text-slate-900 bg-white" /><button className="rounded-xl py-4 bg-gradient-to-r from-[#D080A0] to-[#F0A0C0] font-black uppercase">Envoyer à {to}</button>{status && <p className="text-sm font-bold">{status}</p>}</form></div></div></main>;
}
