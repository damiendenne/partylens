"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { collection, onSnapshot } from "firebase/firestore";
import { ArrowLeft, ArrowRight, CalendarDays, Check, ChevronLeft, ChevronRight, Clock3, Projector, ShieldCheck, Sparkles, Usb } from "lucide-react";
import { db } from "@/lib/firebase";

const MONTHS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const WEEKDAYS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];
const RENTAL_PRICE = 159;
const dateKey = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const displayDate = (key) => new Date(`${key}T12:00:00`).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
const calendarDays = (month) => {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const offset = (first.getDay() + 6) % 7;
  const total = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const days = Array.from({ length: offset }, () => null);
  for (let day = 1; day <= total; day += 1) days.push(new Date(month.getFullYear(), month.getMonth(), day));
  while (days.length % 7) days.push(null);
  return days;
};

function Box({ children, className = "" }) { return <div className={`rounded-3xl border border-white/10 bg-white/[0.04] p-6 ${className}`}>{children}</div>; }

export default function LocationPhotoboothPage() {
  const todayKey = useMemo(() => dateKey(new Date()), []);
  const [step, setStep] = useState(1);
  const [month, setMonth] = useState(() => { const now = new Date(); return new Date(now.getFullYear(), now.getMonth(), 1); });
  const [availability, setAvailability] = useState({});
  const [selectedDate, setSelectedDate] = useState("");
  const [form, setForm] = useState({ name: "", email: "", phone: "", address: "", projector: false, printsQuantity: 0 });
  const [suggestions, setSuggestions] = useState([]);
  const [route, setRoute] = useState(null);
  const [loadingRoute, setLoadingRoute] = useState(false);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => onSnapshot(collection(db, "photoboothAvailability"), (snapshot) => {
    const next = {};
    snapshot.forEach((item) => { const data = item.data(); if (data.date && data.status) next[data.date] = data.status; });
    setAvailability(next);
  }), []);

  useEffect(() => {
    if (form.address.trim().length < 4) { setSuggestions([]); return undefined; }
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(`https://api-adresse.data.gouv.fr/search/?q=${encodeURIComponent(form.address.trim())}&limit=5`);
        const data = await response.json();
        setSuggestions((data.features || []).map((item) => item.properties.label));
      } catch { setSuggestions([]); }
    }, 350);
    return () => clearTimeout(timer);
  }, [form.address]);

  const days = calendarDays(month);
  const deliveryFee = route?.minutes ? Math.max(15, Math.ceil(route.minutes / 30) * 15) : 0;
  const printsFee = Number(form.printsQuantity || 0) * 0.2;
  const total = RENTAL_PRICE + deliveryFee + (form.projector ? 50 : 0) + printsFee;
  const setField = (field, value) => setForm((current) => ({ ...current, [field]: value }));
  const chooseDate = (key) => { setSelectedDate(key); setMessage(""); setStep(3); window.scrollTo({ top: 0, behavior: "smooth" }); };

  const calculateRoute = async (event) => {
    event.preventDefault();
    setMessage("");
    if (!form.address.trim()) { setMessage("Indique l’adresse complète de l’événement."); return; }
    setLoadingRoute(true);
    try {
      const response = await fetch("/api/photobooth-distance", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ address: form.address.trim() }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Impossible de calculer le trajet.");
      setRoute(data);
    } catch (error) { setRoute(null); setMessage(error.message); }
    finally { setLoadingRoute(false); }
  };

  const reserveDate = async () => {
    if (!route || route.minutes > 90) return;
    if (!form.name.trim() || !form.email.trim() || !form.phone.trim()) { setMessage("Renseigne ton nom, ton e-mail et ton téléphone."); return; }
    setSending(true); setMessage("");
    try {
      const response = await fetch("/api/photobooth-reservation", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ date: selectedDate, ...form, routeMinutes: route.minutes, distanceMeters: route.distanceMeters, deliveryFee }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "La demande n’a pas pu être envoyée.");
      setStep(4);
    } catch (error) { setMessage(error.message); }
    finally { setSending(false); }
  };

  const exceptionalMail = () => {
    const subject = encodeURIComponent(`Demande de dérogation photobooth — ${selectedDate}`);
    const body = encodeURIComponent(`Bonjour,\n\nJe souhaite louer le photobooth pour le ${displayDate(selectedDate)}.\n\nAdresse complète de livraison :\n${form.address}\n\nLe trajet dépasse 1 h 30. Pouvez-vous analyser la possibilité d’une dérogation ?\n\nNom : ${form.name}\nE-mail : ${form.email}\nTéléphone : ${form.phone}`);
    window.location.href = `mailto:contact@partylens.fr?subject=${subject}&body=${body}`;
  };

  const selectAddress = (address) => { setField("address", address); setSuggestions([]); };
  const priceCards = [["Frais de trajet 0 à 30 min", "+15 €"], ["Frais de trajet 31 à 60 min", "+30 €"], ["Frais de trajet 61 à 90 min", "+45 €"]];

  return <main className="min-h-screen bg-[#0f071e] text-white">
    <section className="relative overflow-hidden px-6 pb-14 pt-10 sm:px-10 lg:px-16"><div className="pointer-events-none absolute -left-32 top-20 h-80 w-80 rounded-full bg-[#D080A0]/20 blur-3xl" /><div className="relative mx-auto max-w-6xl"><div className="mb-12 flex items-center justify-between gap-4"><div className="text-xs font-black uppercase tracking-[0.3em] text-[#D080A0]">PartyLens · Location photobooth</div><Link href="/" className="rounded-full border border-white/15 px-4 py-2 text-xs font-bold text-white/75">Retour au site</Link></div><div className="grid items-center gap-10 lg:grid-cols-[1.05fr_0.95fr]"><div><p className="mb-4 inline-flex items-center gap-2 rounded-full border border-[#D080A0]/50 bg-[#D080A0]/10 px-4 py-2 text-xs font-black uppercase tracking-wider text-[#f0a0c0]"><Sparkles size={15} /> Photobooth numérique</p><h1 className="max-w-3xl text-4xl font-black uppercase leading-[0.95] sm:text-6xl">Réservez votre date, <span className="text-[#f0a0c0]">simplement.</span></h1><p className="mt-6 max-w-2xl text-base leading-7 text-white/70">La location reste à 159 €. Les frais de trajet, livraison et installation sont calculés automatiquement selon l’adresse complète de votre événement.</p></div><Box className="border-[#D080A0]/40"><p className="text-xs font-black uppercase tracking-widest text-[#f0a0c0]">Prix fixe de location</p><p className="mt-2 text-6xl font-black">159 €</p><p className="mt-2 text-sm text-white/60">pour la location numérique</p><div className="mt-6 space-y-3 text-sm text-white/80"><p className="flex items-center gap-3"><Check className="text-[#f0a0c0]" size={18} /> Livraison et installation obligatoires</p><p className="flex items-center gap-3"><Check className="text-[#f0a0c0]" size={18} /> Clé USB offerte</p><p className="flex items-center gap-3"><Check className="text-[#f0a0c0]" size={18} /> Zone habituelle : trajet jusqu’à 1 h 30</p><p className="text-xs leading-5 text-white/55">Au-delà, une dérogation peut être demandée et analysée par le livreur.</p></div></Box></div></div></section>

    <section className="border-y border-white/10 bg-white/[0.03] px-6 py-10 sm:px-10 lg:px-16"><div className="mx-auto max-w-6xl"><div className="grid gap-3 md:grid-cols-3">{[[1, "Prix fixe", "159 € de location"], [2, "Choix de la date", "Calendrier cliquable"], [3, "Adresse et trajet", "Calcul automatique"]].map(([number, title, text]) => <div key={number} className={`rounded-2xl border p-5 ${step === number ? "border-[#D080A0] bg-[#D080A0]/10" : "border-white/10 bg-[#170c2c]"}`}><p className="text-xs font-black uppercase tracking-widest text-[#f0a0c0]">Étape {number}</p><p className="mt-2 text-lg font-black uppercase">{title}</p><p className="mt-1 text-sm text-white/55">{text}</p></div>)}</div></div></section>

    <section className="px-6 py-14 sm:px-10 lg:px-16"><div className="mx-auto max-w-6xl">
      {step === 1 && <div className="grid gap-8 lg:grid-cols-[1fr_0.85fr]"><Box><p className="text-xs font-black uppercase tracking-[0.3em] text-[#D080A0]">Étape 1</p><h2 className="mt-3 text-3xl font-black uppercase">Votre location</h2><p className="mt-4 text-sm leading-6 text-white/65">Le prix de location est fixe. Les frais de trajet, livraison et installation seront calculés après le choix de l’adresse.</p><div className="mt-8 rounded-3xl border border-[#D080A0]/40 bg-[#D080A0]/10 p-7"><p className="text-sm font-black uppercase text-[#f0a0c0]">Location photobooth numérique</p><p className="mt-2 text-5xl font-black">159 €</p><p className="mt-3 text-sm text-white/65">Livraison, installation et récupération obligatoires en supplément.</p></div><button onClick={() => setStep(2)} className="mt-7 inline-flex items-center gap-2 rounded-xl bg-[#D080A0] px-5 py-3 text-xs font-black uppercase">Choisir une date <ArrowRight size={16} /></button></Box><Box className="bg-[#170c2c]"><h3 className="text-xl font-black uppercase">Inclus dans la location</h3><div className="mt-6 space-y-4 text-sm text-white/75">{["Demandes musicales", "Demandes karaoké", "Galerie photos et diaporama", "Livre d’or numérique", "Photos numériques illimitées", "Clé USB offerte"].map((item) => <p key={item} className="flex items-center gap-3"><Check className="text-[#f0a0c0]" size={18} />{item}</p>)}</div><div className="mt-7 grid gap-3 sm:grid-cols-3">{priceCards.map(([label, price]) => <div key={label} className="rounded-xl border border-white/10 p-3"><p className="text-[11px] font-black uppercase text-white/50">{label}</p><p className="mt-1 font-black text-[#f0a0c0]">{price}</p></div>)}</div></Box></div>}

      {step === 2 && <Box><div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-black uppercase tracking-[0.3em] text-[#D080A0]">Étape 2</p><h2 className="mt-3 text-3xl font-black uppercase">Réserver une date</h2><p className="mt-3 text-sm text-white/60">Clique sur une date disponible pour continuer.</p></div><button onClick={() => setStep(1)} className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-4 py-3 text-xs font-black uppercase"><ArrowLeft size={16} /> Retour</button></div><div className="mt-8 rounded-3xl border border-white/10 bg-[#0f071e] p-4 sm:p-6"><div className="mb-6 flex items-center justify-between gap-4"><button aria-label="Mois précédent" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))} className="rounded-xl border border-white/10 p-3 hover:border-[#D080A0]"><ChevronLeft size={18} /></button><h3 className="text-xl font-black capitalize">{MONTHS[month.getMonth()]} {month.getFullYear()}</h3><button aria-label="Mois suivant" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))} className="rounded-xl border border-white/10 p-3 hover:border-[#D080A0]"><ChevronRight size={18} /></button></div><div className="grid grid-cols-7 gap-2 text-center text-[10px] font-black uppercase text-white/40">{WEEKDAYS.map((day) => <div key={day}>{day}</div>)}{days.map((date, index) => { if (!date) return <div key={`empty-${index}`} />; const key = dateKey(date); const status = availability[key]; const past = key < todayKey; const unavailable = past || status === "reserved" || status === "pending"; return <button key={key} type="button" disabled={unavailable} onClick={() => chooseDate(key)} className={`min-h-12 rounded-xl border text-sm font-bold transition ${status === "reserved" ? "border-red-300/30 bg-red-300/10 text-red-200" : status === "pending" ? "border-amber-300/30 bg-amber-300/10 text-amber-200" : past ? "border-white/5 bg-white/[0.02] text-white/20" : "border-emerald-300/20 bg-emerald-300/10 text-emerald-200 hover:border-[#f0a0c0] hover:bg-[#D080A0]/30"}`}>{date.getDate()}</button>; })}</div><div className="mt-6 flex flex-wrap gap-4 text-xs text-white/60"><span>🟢 Disponible — cliquable</span><span>🟠 En attente</span><span>🔴 Réservée</span></div></div></Box>}

      {step === 3 && <div className="grid gap-8 lg:grid-cols-[1fr_0.75fr]"><Box><div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-black uppercase tracking-[0.3em] text-[#D080A0]">Étape 3</p><h2 className="mt-3 text-3xl font-black uppercase">Adresse et options</h2><p className="mt-3 text-sm text-white/60">Date choisie : <strong className="text-white">{displayDate(selectedDate)}</strong></p></div><button onClick={() => setStep(2)} className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-4 py-3 text-xs font-black uppercase"><ArrowLeft size={16} /> Changer</button></div><form onSubmit={calculateRoute} className="mt-8 space-y-4"><input value={form.name} onChange={(event) => setField("name", event.target.value)} placeholder="Nom et prénom" className="w-full rounded-xl border border-white/15 bg-white/[0.06] p-4 text-sm text-white outline-none focus:border-[#D080A0]" /><input type="email" value={form.email} onChange={(event) => setField("email", event.target.value)} placeholder="E-mail" className="w-full rounded-xl border border-white/15 bg-white/[0.06] p-4 text-sm text-white outline-none focus:border-[#D080A0]" /><input value={form.phone} onChange={(event) => setField("phone", event.target.value)} placeholder="Téléphone" className="w-full rounded-xl border border-white/15 bg-white/[0.06] p-4 text-sm text-white outline-none focus:border-[#D080A0]" /><div className="relative"><textarea required value={form.address} onChange={(event) => setField("address", event.target.value)} placeholder="Adresse complète de livraison : rue, code postal, ville" className="h-28 w-full rounded-xl border border-white/15 bg-white/[0.06] p-4 text-sm text-white outline-none focus:border-[#D080A0]" />{suggestions.length > 0 && <div className="absolute left-0 right-0 top-full z-20 overflow-hidden rounded-xl border border-[#D080A0]/40 bg-[#170c2c] shadow-2xl">{suggestions.map((suggestion) => <button key={suggestion} type="button" onClick={() => selectAddress(suggestion)} className="block w-full border-b border-white/10 px-4 py-3 text-left text-sm text-white/80 hover:bg-[#D080A0]/20">{suggestion}</button>)}</div>}</div><p className="text-xs leading-5 text-white/50">Commence à écrire pour obtenir des propositions automatiques. Si aucune adresse ne convient, tu peux saisir l’adresse manuellement.</p><div className="grid gap-3 sm:grid-cols-2"><label className="flex cursor-pointer items-center gap-3 rounded-xl border border-white/10 bg-white/[0.04] p-4 text-sm"><input type="checkbox" checked={form.projector} onChange={(event) => setField("projector", event.target.checked)} /> Vidéoprojecteur +50 €</label><label className="rounded-xl border border-white/10 bg-white/[0.04] p-4 text-sm"><span className="flex items-center gap-3"><input type="checkbox" checked={form.printsQuantity > 0} onChange={(event) => setField("printsQuantity", event.target.checked ? 100 : 0)} /> Impressions différées</span><select value={form.printsQuantity} onChange={(event) => setField("printsQuantity", Number(event.target.value))} className="mt-3 w-full rounded-lg border border-white/10 bg-[#0f071e] p-2 text-xs text-white"><option value={0}>Aucune impression</option><option value={100}>100 photos — 20 €</option><option value={200}>200 photos — 40 €</option><option value={300}>300 photos — 60 €</option><option value={400}>400 photos — 80 €</option></select></label></div><p className="text-xs leading-5 text-white/55">Les impressions sont réalisées après l’événement et livrées à l’adresse de domicile indiquée. Quantité par tranches de 100 photos. Les tranches non utilisées sont remboursées après vérification.</p><button disabled={loadingRoute} className="inline-flex items-center gap-2 rounded-xl bg-[#D080A0] px-5 py-3 text-xs font-black uppercase disabled:opacity-50">{loadingRoute ? "Calcul du trajet…" : "Calculer les frais de trajet"} <ArrowRight size={16} /></button></form>{message && <p className="mt-5 rounded-xl border border-[#D080A0]/40 bg-[#D080A0]/10 p-4 text-sm text-[#f0c1d4]">{message}</p>}</Box><Box className="bg-[#170c2c]"><p className="text-xs font-black uppercase tracking-[0.3em] text-[#D080A0]">Récapitulatif</p><div className="mt-5 space-y-4 text-sm"><div className="flex justify-between gap-4"><span className="text-white/60">Location fixe</span><strong>159 €</strong></div>{route && <div className="flex justify-between gap-4"><span className="flex items-center gap-2 text-white/60"><Clock3 size={15} /> Temps de route</span><strong>{route.minutes} min</strong></div>}{route && route.minutes <= 90 && <div className="flex justify-between gap-4"><span className="text-white/60">Frais de trajet, livraison et installation</span><strong>{deliveryFee} €</strong></div>}{form.projector && <div className="flex justify-between gap-4"><span className="text-white/60">Vidéoprojecteur</span><strong>50 €</strong></div>}{form.printsQuantity > 0 && <div className="flex justify-between gap-4"><span className="text-white/60">Impressions livrées à domicile</span><strong>{printsFee} €</strong></div>}<div className="border-t border-white/10 pt-5"><div className="flex justify-between gap-4 text-xl"><span>Total estimé</span><strong className="text-[#f0a0c0]">{route && route.minutes <= 90 ? `${total} €` : "—"}</strong></div></div></div>{route && route.minutes <= 90 && <button onClick={reserveDate} disabled={sending} className="mt-7 w-full rounded-xl bg-[#D080A0] px-5 py-4 text-xs font-black uppercase disabled:opacity-50">{sending ? "Enregistrement…" : "Demander la réservation"}</button>}{route && route.minutes > 90 && <div className="mt-7 rounded-2xl border border-amber-300/30 bg-amber-300/10 p-5"><p className="font-black text-amber-100">Dérogation nécessaire</p><p className="mt-2 text-sm leading-6 text-amber-50/75">Le trajet dépasse 1 h 30. Une livraison plus éloignée peut être possible, mais uniquement après analyse et accord du livreur.</p><button onClick={exceptionalMail} className="mt-4 rounded-xl bg-amber-200 px-4 py-3 text-xs font-black uppercase text-[#321b05]">Demander l’analyse du livreur</button></div>}</Box></div>}
      {step === 4 && <div className="mx-auto max-w-2xl rounded-3xl border border-emerald-300/30 bg-emerald-300/10 p-8 text-center"><CalendarDays className="mx-auto text-emerald-200" size={42} /><h2 className="mt-5 text-3xl font-black uppercase">Demande envoyée</h2><p className="mt-4 text-sm leading-6 text-white/70">La date du {displayDate(selectedDate)} est placée en attente. PartyLens va vérifier la demande et te confirmer la réservation par e-mail.</p><Link href="/" className="mt-7 inline-flex items-center gap-2 rounded-xl bg-[#D080A0] px-5 py-3 text-xs font-black uppercase">Retour au site <ArrowRight size={16} /></Link></div>}
    </div></section>
    <section className="border-t border-white/10 bg-[#170c2c] px-6 py-12 sm:px-10 lg:px-16"><div className="mx-auto grid max-w-6xl gap-5 md:grid-cols-3"><div className="rounded-2xl border border-white/10 p-5"><Projector className="text-[#f0a0c0]" size={22} /><p className="mt-4 font-black uppercase">Option vidéoprojecteur</p><p className="mt-2 text-sm text-white/55">+50 € si PartyLens fournit le matériel.</p></div><div className="rounded-2xl border border-white/10 p-5"><Usb className="text-[#f0a0c0]" size={22} /><p className="mt-4 font-black uppercase">Clé USB offerte</p><p className="mt-2 text-sm text-white/55">Impressions différées livrées à domicile en tranches de 100.</p></div><div className="rounded-2xl border border-white/10 p-5"><ShieldCheck className="text-[#f0a0c0]" size={22} /><p className="mt-4 font-black uppercase">Dérogation possible</p><p className="mt-2 text-sm text-white/55">Au-delà de 1 h 30, analyse obligatoire par le livreur.</p></div></div></section>
  </main>;
}
