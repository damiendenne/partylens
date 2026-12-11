"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { collection, onSnapshot } from "firebase/firestore";
import { ArrowRight, CalendarDays, Check, ChevronLeft, ChevronRight, MapPin, Projector, ShieldCheck, Sparkles, Usb } from "lucide-react";
import { db } from "@/lib/firebase";

const MONTHS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const WEEKDAYS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];

const formatDateKey = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const calendarDays = (monthDate) => {
  const first = new Date(monthDate.getFullYear(), monthDate.getMonth(), 1);
  const offset = (first.getDay() + 6) % 7;
  const lastDay = new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 0).getDate();
  const days = [];
  for (let index = 0; index < offset; index += 1) days.push(null);
  for (let day = 1; day <= lastDay; day += 1) days.push(new Date(monthDate.getFullYear(), monthDate.getMonth(), day));
  while (days.length % 7) days.push(null);
  return days;
};

export default function LocationPhotoboothPage() {
  const today = useMemo(() => new Date(), []);
  const [month, setMonth] = useState(new Date(today.getFullYear(), today.getMonth(), 1));
  const [availability, setAvailability] = useState({});

  useEffect(() => onSnapshot(collection(db, "photoboothAvailability"), (snapshot) => {
    const next = {};
    snapshot.forEach((item) => {
      const data = item.data();
      if (data.date && data.status) next[data.date] = { status: data.status, label: data.label || "" };
    });
    setAvailability(next);
  }), []);

  const days = calendarDays(month);
  return (
    <main className="min-h-screen bg-[#0f071e] text-white">
      <section className="relative overflow-hidden px-6 pb-16 pt-12 sm:px-10 lg:px-16">
        <div className="pointer-events-none absolute -left-32 top-20 h-80 w-80 rounded-full bg-[#D080A0]/20 blur-3xl" />
        <div className="pointer-events-none absolute right-0 top-0 h-96 w-96 rounded-full bg-[#f0a0c0]/10 blur-3xl" />
        <div className="relative mx-auto max-w-6xl">
          <div className="mb-12 flex items-center justify-between gap-4">
            <div className="text-xs font-black uppercase tracking-[0.3em] text-[#D080A0]">PartyLens · Location</div>
            <Link href="/" className="rounded-full border border-white/15 px-4 py-2 text-xs font-bold text-white/75 transition hover:border-[#D080A0] hover:text-white">Retour au site</Link>
          </div>
          <div className="grid items-center gap-12 lg:grid-cols-[1.1fr_0.9fr]">
            <div>
              <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-[#D080A0]/50 bg-[#D080A0]/10 px-4 py-2 text-xs font-black uppercase tracking-wider text-[#f0a0c0]"><Sparkles size={15} /> Photobooth numérique</p>
              <h1 className="max-w-3xl text-4xl font-black uppercase leading-[0.95] sm:text-6xl">Le souvenir de votre soirée, <span className="text-[#f0a0c0]">en grand.</span></h1>
              <p className="mt-6 max-w-2xl text-base leading-7 text-white/70">Un photobooth PartyLens livré, installé et prêt à faire vivre votre événement. Vos invités profitent de toutes les fonctions de la page invité, sans application à installer.</p>
              <div className="mt-8 flex flex-wrap gap-3">
                <a href="#planning" className="inline-flex items-center gap-2 rounded-xl bg-[#D080A0] px-5 py-3 text-xs font-black uppercase text-white shadow-lg shadow-[#D080A0]/20">Voir les disponibilités <ArrowRight size={16} /></a>
                <a href="/contact" className="rounded-xl border border-white/15 px-5 py-3 text-xs font-black uppercase text-white/80 transition hover:border-[#D080A0] hover:text-white">Demander une date</a>
              </div>
            </div>
            <div className="rounded-[2rem] border border-[#D080A0]/40 bg-white/[0.06] p-7 shadow-2xl shadow-black/30">
              <div className="flex items-start justify-between gap-5"><div><p className="text-xs font-black uppercase tracking-widest text-[#f0a0c0]">À partir de</p><p className="mt-2 text-5xl font-black">174 €</p><p className="mt-2 text-sm text-white/60">livraison et installation incluses</p></div><div className="rounded-2xl bg-[#D080A0]/15 p-4 text-[#f0a0c0]"><CalendarDays size={30} /></div></div>
              <div className="mt-7 space-y-3 text-sm text-white/80"><p className="flex items-center gap-3"><Check className="text-[#f0a0c0]" size={18} /> Photos numériques illimitées</p><p className="flex items-center gap-3"><Check className="text-[#f0a0c0]" size={18} /> Clé USB offerte</p><p className="flex items-center gap-3"><Check className="text-[#f0a0c0]" size={18} /> Livraison jusqu’à 1 h 30 autour de Fegreac</p></div>
            </div>
          </div>
        </div>
      </section>

      <section className="border-y border-white/10 bg-white/[0.03] px-6 py-16 sm:px-10 lg:px-16">
        <div className="mx-auto max-w-6xl"><div className="mb-8"><p className="text-xs font-black uppercase tracking-[0.3em] text-[#D080A0]">Un forfait simple</p><h2 className="mt-3 text-3xl font-black uppercase sm:text-4xl">Tout ce qu’il faut pour la soirée</h2></div>
          <div className="grid gap-5 lg:grid-cols-3">
            {[{ title: "0 à 30 minutes", price: "174 €", text: "159 € de location + 15 € de livraison, installation et récupération." }, { title: "31 à 60 minutes", price: "189 €", text: "159 € de location + 30 € de déplacement." }, { title: "61 à 90 minutes", price: "204 €", text: "159 € de location + 45 € de déplacement. Au-delà, la réservation est refusée." }].map((item) => <article key={item.title} className="rounded-3xl border border-white/10 bg-[#170c2c] p-6"><p className="text-xs font-black uppercase tracking-wider text-[#f0a0c0]">{item.title}</p><p className="mt-3 text-4xl font-black">{item.price}</p><p className="mt-3 text-sm leading-6 text-white/60">{item.text}</p></article>)}
          </div>
          <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-4">{["Demandes musicales", "Demandes karaoké", "Galerie photos et diaporama", "Livre d’or numérique"].map((item) => <div key={item} className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.04] p-4 text-sm font-bold"><Check className="shrink-0 text-[#f0a0c0]" size={17} />{item}</div>)}</div>
        </div>
      </section>

      <section className="px-6 py-16 sm:px-10 lg:px-16"><div className="mx-auto grid max-w-6xl gap-6 lg:grid-cols-2"><div className="rounded-3xl border border-white/10 bg-white/[0.04] p-7"><div className="mb-5 flex items-center gap-3 text-[#f0a0c0]"><Projector size={22} /><h2 className="text-xl font-black uppercase text-white">Option vidéoprojecteur</h2></div><p className="text-3xl font-black text-[#f0a0c0]">+50 €</p><p className="mt-3 text-sm leading-6 text-white/65">Le vidéoprojecteur peut être ajouté à la location. Si vous avez votre propre ordinateur et votre propre vidéoprojecteur, vous pouvez les utiliser sans supplément.</p></div><div className="rounded-3xl border border-white/10 bg-white/[0.04] p-7"><div className="mb-5 flex items-center gap-3 text-[#f0a0c0]"><Usb size={22} /><h2 className="text-xl font-black uppercase text-white">Souvenirs</h2></div><p className="text-sm leading-6 text-white/65">La clé USB avec les photos de votre événement est offerte. Vous pouvez aussi demander 100 impressions photo réalisées après la soirée pour seulement <strong className="text-white">20 €</strong>.</p></div></div></section>

      <section className="px-6 pb-16 sm:px-10 lg:px-16"><div className="mx-auto max-w-6xl"><p className="text-xs font-black uppercase tracking-[0.3em] text-[#D080A0]">Découvrez la borne</p><h2 className="mt-3 text-3xl font-black uppercase sm:text-4xl">Un photobooth fait pour vos soirées</h2><p className="mt-4 max-w-2xl text-sm leading-6 text-white/60">Une borne PartyLens en bois, avec écran tactile et ambiance lumineuse. Les photos ci-dessous montrent le rendu du photobooth installé en situation.</p><div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{[1, 2, 3, 4].map((number) => <div key={number} className="overflow-hidden rounded-3xl border border-white/10 bg-white/[0.04]"><img src={`/photobooth-location-${number}.jpg`} alt={`Photobooth PartyLens en situation ${number}`} className="h-72 w-full object-cover transition duration-500 hover:scale-105" /></div>)}</div></div></section>

      <section id="planning" className="bg-[#170c2c] px-6 py-16 sm:px-10 lg:px-16"><div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[1fr_0.85fr]"><div><p className="text-xs font-black uppercase tracking-[0.3em] text-[#D080A0]">Planning de location</p><h2 className="mt-3 text-3xl font-black uppercase sm:text-4xl">Vérifiez votre date</h2><p className="mt-4 max-w-xl text-sm leading-6 text-white/60">Les dates réservées ou en attente sont affichées ici. Une date libre doit ensuite être confirmée par PartyLens avant le paiement.</p><div className="mt-7 rounded-3xl border border-white/10 bg-[#0f071e] p-5"><div className="mb-5 flex items-center justify-between gap-4"><button aria-label="Mois précédent" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))} className="rounded-xl border border-white/10 p-2 text-white/70 hover:border-[#D080A0] hover:text-white"><ChevronLeft size={18} /></button><h3 className="text-lg font-black capitalize">{MONTHS[month.getMonth()]} {month.getFullYear()}</h3><button aria-label="Mois suivant" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))} className="rounded-xl border border-white/10 p-2 text-white/70 hover:border-[#D080A0] hover:text-white"><ChevronRight size={18} /></button></div><div className="grid grid-cols-7 gap-2 text-center text-[10px] font-black uppercase text-white/40">{WEEKDAYS.map((day) => <div key={day}>{day}</div>)}{days.map((date, index) => { if (!date) return <div key={`empty-${index}`} />; const key = formatDateKey(date); const state = availability[key]; const isPast = key < formatDateKey(today); const status = isPast ? "past" : state?.status || "available"; return <div key={key} title={state?.label || "Date disponible"} className={`flex min-h-11 items-center justify-center rounded-xl border text-sm font-bold ${status === "reserved" ? "border-red-300/30 bg-red-300/10 text-red-200" : status === "pending" ? "border-amber-300/30 bg-amber-300/10 text-amber-200" : status === "past" ? "border-white/5 bg-white/[0.02] text-white/20" : "border-emerald-300/20 bg-emerald-300/10 text-emerald-200"}`}>{date.getDate()}</div>; })}</div><div className="mt-6 flex flex-wrap gap-4 text-xs text-white/60"><span className="flex items-center gap-2"><i className="h-3 w-3 rounded-full bg-emerald-300/70" /> Disponible</span><span className="flex items-center gap-2"><i className="h-3 w-3 rounded-full bg-amber-300/70" /> En attente</span><span className="flex items-center gap-2"><i className="h-3 w-3 rounded-full bg-red-300/70" /> Réservée</span></div></div></div><div className="flex flex-col justify-center rounded-3xl border border-[#D080A0]/30 bg-[#D080A0]/10 p-7"><MapPin className="text-[#f0a0c0]" size={28} /><h3 className="mt-5 text-2xl font-black uppercase">Une date vous intéresse ?</h3><p className="mt-3 text-sm leading-6 text-white/70">Choisissez une date libre dans le calendrier puis contactez-nous. Nous confirmerons la disponibilité et le lieu de livraison avant toute réservation.</p><Link href="/contact" className="mt-7 inline-flex w-fit items-center gap-2 rounded-xl bg-[#D080A0] px-5 py-3 text-xs font-black uppercase">Demander la date <ArrowRight size={16} /></Link><div className="mt-7 flex items-start gap-3 border-t border-white/10 pt-5 text-xs leading-5 text-white/55"><ShieldCheck className="mt-0.5 shrink-0 text-[#f0a0c0]" size={17} />Les dates affichées ne deviennent réservées qu’après confirmation de PartyLens.</div></div></div></section>
    </main>
  );
}
