"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { auth, db } from "@/lib/firebase";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { collection, doc, onSnapshot } from "firebase/firestore";
import { CalendarDays, ChevronLeft, ChevronRight, Clock3, Download, LogOut, MapPin, Plus, Check, X, Loader2, Trash2 } from "lucide-react";

const OWNER_EMAIL = "damiendenne.nicolastual@outlook.fr";
const WEEKDAYS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];

function dateId(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function displayDate(value) {
  return new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date(`${value}T12:00:00`));
}

function duration(minutes) {
  const value = Number(minutes);
  if (!Number.isFinite(value)) return "—";
  const h = Math.floor(value / 60);
  const m = value % 60;
  return h ? `${h} h${m ? ` ${m} min` : ""}` : `${m} min`;
}

function calendarFile(reservation) {
  const start = `${reservation.date.replaceAll("-", "")}T${(reservation.deliveryTime || "10:00").replace(":", "")}00`;
  const next = new Date(`${reservation.date}T${reservation.deliveryTime || "10:00"}:00`);
  next.setDate(next.getDate() + 1);
  const end = `${dateId(next).replaceAll("-", "")}T${(reservation.pickupTime || reservation.deliveryTime || "10:00").replace(":", "")}00`;
  const ics = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//PartyLens//Photobooth//FR", "BEGIN:VEVENT",
    `UID:partylens-${reservation.id}@partylens.fr`, `DTSTART:${start}`, `DTEND:${end}`,
    `SUMMARY:Photobooth PartyLens — ${reservation.name || "Réservation"}`,
    `LOCATION:${String(reservation.address || "").replaceAll("\n", " ")}`,
    `DESCRIPTION:Livraison et installation du photobooth. Retrait le lendemain à ${reservation.pickupTime || reservation.deliveryTime || "10:00"}.`,
    "END:VEVENT", "END:VCALENDAR"
  ].join("\r\n");
  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `partylens-${reservation.date}.ics`;
  link.click();
  URL.revokeObjectURL(url);
}

export default function PhotoboothAdminPage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [availability, setAvailability] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");
  const [manualDate, setManualDate] = useState("");
  const [manualLabel, setManualLabel] = useState("Indisponible");
  const [bookingType, setBookingType] = useState("unavailable");
  const [manualBooking, setManualBooking] = useState({ name: "", email: "", phone: "", address: "", deliveryTime: "10:00", pickupTime: "10:00", paymentStatus: "unpaid" });
  const [selectedDate, setSelectedDate] = useState("");

  useEffect(() => onAuthStateChanged(auth, (current) => {
    if (!current) router.replace(`/login?redirect=${encodeURIComponent('/agenda')}`);
    else if (!current.emailVerified || current.email?.toLowerCase() !== OWNER_EMAIL) router.replace("/admin");
    else { setUser(current); setLoading(false); }
  }), [router]);

  useEffect(() => {
    if (!user) return undefined;
    const unavailability = onSnapshot(collection(db, "photoboothAvailability"), (snap) => setAvailability(snap.docs.map((item) => ({ id: item.id, ...item.data() }))));
    const unreservations = onSnapshot(collection(db, "photoboothReservations"), (snap) => setReservations(snap.docs.map((item) => ({ id: item.id, ...item.data() })).sort((a, b) => String(a.date).localeCompare(String(b.date)))));
    return () => { unavailability(); unreservations(); };
  }, [user]);

  const pending = reservations.filter((item) => item.status === "pending");
  const confirmed = reservations.filter((item) => item.status === "confirmed");
  const calendarDays = useMemo(() => {
    const first = new Date(month.getFullYear(), month.getMonth(), 1);
    const offset = (first.getDay() + 6) % 7;
    const count = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    return Array.from({ length: Math.ceil((offset + count) / 7) * 7 }, (_, index) => {
      const day = index - offset + 1;
      return day < 1 || day > count ? null : new Date(month.getFullYear(), month.getMonth(), day);
    });
  }, [month]);

  const statusFor = (id) => availability.find((item) => item.id === id);
  const processReservation = async (reservation, status) => {
    setBusy(reservation.id);
    try {
      const token = await user.getIdToken();
      const response = await fetch("/api/photobooth-reservation/status", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ reservationId: reservation.id, status }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Erreur");
      setMessage(status === "confirmed" ? "Réservation confirmée et ajoutée à l’agenda." : `${status === "cancelled" ? "Réservation annulée" : "Demande refusée"} et date libérée.${data.emailSent === false ? " L’e-mail au client n’a pas pu être envoyé." : ""}`);
    } catch (error) { setMessage(error.message); }
    finally { setBusy(""); }
  };

  const addManualBlock = async (event) => {
    event.preventDefault();
    if (!manualDate) return;
    try {
      const token = await user.getIdToken();
      const response = await fetch("/api/photobooth-availability", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ date: manualDate, label: manualLabel || "Indisponible", type: bookingType, booking: manualBooking }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Le blocage a échoué.");
      setMessage(bookingType === "rental" ? "Location ajoutée directement à l’agenda." : "Date bloquée dans l’agenda."); setManualDate("");
      setManualBooking({ name: "", email: "", phone: "", address: "", deliveryTime: "10:00", pickupTime: "10:00", paymentStatus: "unpaid" });
    } catch (error) {
      console.error(error);
      setMessage(error.message || "Le blocage a échoué. Recharge la page et réessaie.");
    }
  };

  const removeManualBlock = async (item) => {
    if (!item.manual || !window.confirm(`Supprimer cet élément et libérer le ${displayDate(item.date)} ?`)) return;
    try {
      const token = await user.getIdToken();
      const response = await fetch("/api/photobooth-availability", { method: "DELETE", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ date: item.date }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "La date n’a pas pu être libérée.");
      setMessage("Date libérée.");
    } catch (error) { setMessage(error.message); }
  };

  const removeConfirmedReservation = async (item) => {
    const action = item.manual ? "Supprimer cette location ajoutée manuellement et libérer la date ?" : "Annuler cette réservation et libérer la date ? Le client sera prévenu par e-mail.";
    if (!window.confirm(action)) return;
    setBusy(item.id);
    try {
      const token = await user.getIdToken();
      const response = item.manual
        ? await fetch("/api/photobooth-availability", { method: "DELETE", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ date: item.date }) })
        : await fetch("/api/photobooth-reservation/status", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ reservationId: item.id, status: "cancelled" }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "La suppression a échoué.");
      setMessage(item.manual ? "Location supprimée et date libérée." : `Réservation annulée et date libérée.${data.emailSent === false ? " L’e-mail au client n’a pas pu être envoyé." : ""}`);
    } catch (error) { setMessage(error.message); }
    finally { setBusy(""); }
  };

  if (loading) return <main className="min-h-screen bg-[#0f071e] text-white grid place-items-center"><Loader2 className="animate-spin text-[#f0a0c0]" /></main>;

  return <main className="min-h-screen bg-[#0f071e] text-white px-4 py-5 sm:px-8 lg:px-12">
    <div className="mx-auto max-w-7xl">
      <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div><p className="text-xs font-black uppercase tracking-[0.3em] text-[#f0a0c0]">PartyLens · espace privé</p><h1 className="mt-2 text-3xl font-black sm:text-4xl">Agenda photobooth</h1><p className="mt-1 text-sm text-white/60">Demandes, réservations et organisation de tes livraisons.</p></div>
        <div className="flex gap-2"><button onClick={() => router.push("/admin")} className="rounded-xl border border-white/15 px-4 py-3 text-xs font-bold">Mon espace</button><button onClick={() => signOut(auth)} className="flex items-center gap-2 rounded-xl border border-white/15 px-4 py-3 text-xs font-bold"><LogOut size={15} /> Déconnexion</button></div>
      </header>
      {message && <div className="mb-5 rounded-2xl border border-[#f0a0c0]/40 bg-[#f0a0c0]/10 px-4 py-3 text-sm text-[#ffd4e4]">{message}<button className="float-right" onClick={() => setMessage("")}>×</button></div>}
      <div className="grid gap-6 lg:grid-cols-[1.25fr_0.75fr]">
        <section className="rounded-3xl border border-white/10 bg-[#170c2c] p-4 sm:p-6">
          <div className="mb-5 flex items-center justify-between"><button onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))} className="rounded-xl border border-white/10 p-2"><ChevronLeft size={18} /></button><h2 className="text-xl font-black capitalize">{new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric" }).format(month)}</h2><button onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))} className="rounded-xl border border-white/10 p-2"><ChevronRight size={18} /></button></div>
          <div className="grid grid-cols-7 gap-1.5 text-center">{WEEKDAYS.map((day) => <div key={day} className="pb-2 text-[11px] font-black uppercase text-white/45">{day}</div>)}{calendarDays.map((day, index) => { const id = day && dateId(day); const state = id && statusFor(id); const reservation = id && reservations.find((item) => item.date === id && ["pending", "confirmed"].includes(item.status)); return <button type="button" key={index} onClick={() => day && setSelectedDate(id)} className={`min-h-20 rounded-xl border p-2 text-left transition hover:border-[#f0a0c0] ${day ? "border-white/10 bg-[#0f071e]" : "border-transparent bg-transparent"} ${state?.status === "reserved" ? "border-[#f0a0c0]/60" : state?.status === "pending" ? "border-amber-300/60" : ""}`}>{day && <><div className="flex items-center justify-between"><span className="text-sm font-black">{day.getDate()}</span>{state && <span className={`h-2 w-2 rounded-full ${state.status === "pending" ? "bg-amber-300" : "bg-[#f0a0c0]"}`} />}</div>{reservation && <p className="mt-2 line-clamp-3 text-[10px] leading-4 text-white/65">{reservation.status === "pending" ? "En attente" : "Confirmée"}<br />{reservation.deliveryTime || "10:00"}<br />{reservation.name}</p>}{state?.manual && <span onClick={(event) => { event.stopPropagation(); removeManualBlock(state); }} className="mt-2 block text-[10px] text-[#f0a0c0]">Libérer</span>}</>}</button>})}</div>
          <div className="mt-4 flex flex-wrap gap-4 text-xs text-white/60"><span><i className="mr-2 inline-block h-2.5 w-2.5 rounded-full bg-[#f0a0c0]" />Réservé</span><span><i className="mr-2 inline-block h-2.5 w-2.5 rounded-full bg-amber-300" />En attente</span><span><i className="mr-2 inline-block h-2.5 w-2.5 rounded-full bg-white/30" />Libre</span></div>
        </section>
        <section className="rounded-3xl border border-white/10 bg-[#170c2c] p-5"><div className="flex items-center gap-3"><CalendarDays className="text-[#f0a0c0]" /><div><h2 className="font-black">Ajouter une date</h2><p className="text-xs text-white/55">Indisponibilité personnelle ou location directe.</p></div></div><form onSubmit={addManualBlock} className="mt-5 grid gap-3"><input required type="date" value={manualDate} onChange={(event) => setManualDate(event.target.value)} className="rounded-xl border border-white/10 bg-[#0f071e] px-4 py-3 text-white" /><div className="grid grid-cols-2 gap-2"><button type="button" onClick={() => setBookingType("unavailable")} className={`rounded-xl border px-3 py-3 text-xs font-black ${bookingType === "unavailable" ? "border-[#f0a0c0] bg-[#f0a0c0]/15 text-[#ffd4e4]" : "border-white/10 text-white/60"}`}>Indisponible</button><button type="button" onClick={() => setBookingType("rental")} className={`rounded-xl border px-3 py-3 text-xs font-black ${bookingType === "rental" ? "border-[#f0a0c0] bg-[#f0a0c0]/15 text-[#ffd4e4]" : "border-white/10 text-white/60"}`}>Louer</button></div>{bookingType === "unavailable" ? <input value={manualLabel} onChange={(event) => setManualLabel(event.target.value)} placeholder="Motif (ex. congé)" className="rounded-xl border border-white/10 bg-[#0f071e] px-4 py-3 text-white placeholder:text-white/35" /> : <div className="grid gap-3"><input required value={manualBooking.name} onChange={(event) => setManualBooking({ ...manualBooking, name: event.target.value })} placeholder="Nom du client" className="rounded-xl border border-white/10 bg-[#0f071e] px-4 py-3 text-white placeholder:text-white/35" /><input required type="email" value={manualBooking.email} onChange={(event) => setManualBooking({ ...manualBooking, email: event.target.value })} placeholder="E-mail" className="rounded-xl border border-white/10 bg-[#0f071e] px-4 py-3 text-white placeholder:text-white/35" /><input required type="tel" value={manualBooking.phone} onChange={(event) => setManualBooking({ ...manualBooking, phone: event.target.value })} placeholder="Téléphone" className="rounded-xl border border-white/10 bg-[#0f071e] px-4 py-3 text-white placeholder:text-white/35" /><textarea required value={manualBooking.address} onChange={(event) => setManualBooking({ ...manualBooking, address: event.target.value })} placeholder="Adresse complète de livraison" rows={3} className="rounded-xl border border-white/10 bg-[#0f071e] px-4 py-3 text-white placeholder:text-white/35" /><div className="grid grid-cols-2 gap-2"><label className="text-xs text-white/60">Livraison<input type="time" value={manualBooking.deliveryTime} onChange={(event) => setManualBooking({ ...manualBooking, deliveryTime: event.target.value })} className="mt-1 w-full rounded-xl border border-white/10 bg-[#0f071e] px-3 py-3 text-white" /></label><label className="text-xs text-white/60">Retrait J+1<input type="time" value={manualBooking.pickupTime} onChange={(event) => setManualBooking({ ...manualBooking, pickupTime: event.target.value })} className="mt-1 w-full rounded-xl border border-white/10 bg-[#0f071e] px-3 py-3 text-white" /></label></div><select value={manualBooking.paymentStatus} onChange={(event) => setManualBooking({ ...manualBooking, paymentStatus: event.target.value })} className="rounded-xl border border-white/10 bg-[#0f071e] px-4 py-3 text-white"><option value="unpaid">Paiement non reçu</option><option value="paid">Déjà payé</option></select></div>}<button className="flex items-center justify-center gap-2 rounded-xl bg-[#D080A0] px-4 py-3 text-sm font-black"><Plus size={16} /> {bookingType === "rental" ? "Ajouter la location" : "Bloquer la date"}</button></form></section>
      </div>
      <section className="mt-6 rounded-3xl border border-white/10 bg-[#170c2c] p-5 sm:p-6"><div className="mb-5 flex items-center justify-between"><div><h2 className="text-xl font-black">Demandes à traiter</h2><p className="text-sm text-white/55">Tu gardes le contrôle : rien n’est confirmé automatiquement.</p></div><span className="rounded-full bg-amber-300/15 px-3 py-1 text-xs font-black text-amber-200">{pending.length} en attente</span></div>{pending.length === 0 ? <p className="rounded-2xl border border-dashed border-white/15 p-6 text-center text-sm text-white/50">Aucune demande en attente.</p> : <div className="grid gap-4">{pending.map((item) => <ReservationCard key={item.id} item={item} busy={busy === item.id} onAction={processReservation} />)}</div>}</section>
       <section className="mt-6 rounded-3xl border border-white/10 bg-[#170c2c] p-5 sm:p-6"><h2 className="mb-4 text-xl font-black">Réservations confirmées</h2>{confirmed.length === 0 ? <p className="text-sm text-white/50">Ton agenda confirmé est vide.</p> : <div className="grid gap-3">{confirmed.map((item) => <div key={item.id} className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-[#0f071e] p-4 sm:flex-row sm:items-center sm:justify-between"><div><p className="font-black capitalize">{displayDate(item.date)}</p><p className="mt-1 text-sm text-white/65">{item.name} · livraison {item.deliveryTime || "10:00"}, retrait J+1 {item.pickupTime || item.deliveryTime || "10:00"} · paiement : {item.paymentStatus === "paid" ? "Payé" : "Non payé"}</p></div><div className="flex flex-wrap gap-2"><button type="button" onClick={() => calendarFile(item)} className="flex items-center justify-center gap-2 rounded-xl border border-[#f0a0c0]/50 px-3 py-2 text-xs font-bold text-[#ffd4e4]"><Download size={15} /> Ajouter à mon calendrier</button><button type="button" disabled={busy === item.id} onClick={() => removeConfirmedReservation(item)} className="flex items-center justify-center gap-2 rounded-xl border border-red-300/40 px-3 py-2 text-xs font-bold text-red-200 disabled:opacity-50" aria-label={item.manual ? "Supprimer cette location manuelle" : "Annuler cette réservation"}>{busy === item.id ? <Loader2 className="animate-spin" size={15} /> : <Trash2 size={15} />}{item.manual ? "Supprimer" : "Annuler"}</button></div></div>)}</div>}</section>
       {selectedDate && <DateDetails date={selectedDate} availability={statusFor(selectedDate)} reservations={reservations.filter((item) => item.date === selectedDate)} user={user} onClose={() => setSelectedDate("")} onMessage={setMessage} onCancelReservation={processReservation} onUnblock={removeManualBlock} />}
    </div>
  </main>;
}

function ReservationCard({ item, busy, onAction }) {
  return <article className="rounded-2xl border border-amber-300/25 bg-[#0f071e] p-4"><div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between"><div><p className="text-lg font-black capitalize">{displayDate(item.date)}</p><div className="mt-3 grid gap-2 text-sm text-white/70 sm:grid-cols-2"><p><Clock3 className="mr-2 inline text-[#f0a0c0]" size={15} />Livraison {item.deliveryTime || "10:00"} · retrait J+1 {item.pickupTime || item.deliveryTime || "10:00"}</p><p><MapPin className="mr-2 inline text-[#f0a0c0]" size={15} />{item.address}</p><p>Client : <strong className="text-white">{item.name}</strong></p><p>Contact : {item.phone} · {item.email}</p><p>Trajet : {duration(item.routeMinutes)} · frais : {item.deliveryFee || 15} €</p><p>Options : {item.projector ? "Vidéoprojecteur" : "Sans vidéoprojecteur"}{item.printsQuantity ? ` · ${item.printsQuantity} impressions` : ""}</p></div></div><div className="flex shrink-0 gap-2"><button disabled={busy} onClick={() => onAction(item, "confirmed")} className="flex items-center gap-1 rounded-xl bg-emerald-500/90 px-3 py-2 text-xs font-black text-white disabled:opacity-50"><Check size={15} /> Accepter</button><button disabled={busy} onClick={() => onAction(item, "cancelled")} className="flex items-center gap-1 rounded-xl border border-red-300/40 px-3 py-2 text-xs font-black text-red-200 disabled:opacity-50"><X size={15} /> Refuser</button></div></div></article>;
}

function DateDetails({ date, availability, reservations, user, onClose, onMessage, onCancelReservation, onUnblock }) {
  const [busy, setBusy] = useState(false);
  const reservation = reservations.find((item) => ["pending", "confirmed"].includes(item.status));

  const postReservationAction = async (body, successMessage) => {
    if (!reservation) return;
    setBusy(true);
    try {
      const token = await user.getIdToken();
      const response = await fetch("/api/photobooth-reservation/status", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ reservationId: reservation.id, ...body })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Erreur");
      onMessage(successMessage);
    } catch (error) {
      onMessage(error.message);
    } finally {
      setBusy(false);
    }
  };

  const updatePayment = (paymentStatus) => postReservationAction({ paymentStatus }, paymentStatus === "paid" ? "Réservation marquée comme payée." : "Réservation marquée comme non payée.");
  const refundDeposit = () => {
    if (window.confirm("Confirmer le remboursement de la caution de 300 € ?")) {
      postReservationAction({ depositAction: "refund" }, "Caution remboursée.");
    }
  };

  return <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4" onClick={onClose}>
    <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-[#f0a0c0]/40 bg-[#170c2c] p-5 shadow-2xl sm:p-7" onClick={(event) => event.stopPropagation()}>
      <div className="flex items-start justify-between gap-4"><div><p className="text-xs font-black uppercase tracking-widest text-[#f0a0c0]">Détails de la date</p><h2 className="mt-2 text-2xl font-black capitalize">{displayDate(date)}</h2></div><button onClick={onClose} className="rounded-xl border border-white/15 px-3 py-2 text-xl">×</button></div>
      {reservation ? <div className="mt-6 grid gap-3 text-sm text-white/75">
        <p><strong className="text-white">Client :</strong> {reservation.name}</p>
        <p><strong className="text-white">E-mail :</strong> <a className="text-[#ffd4e4]" href={`mailto:${reservation.email}`}>{reservation.email}</a></p>
        <p><strong className="text-white">Téléphone :</strong> <a className="text-[#ffd4e4]" href={`tel:${reservation.phone}`}>{reservation.phone}</a></p>
        <p><strong className="text-white">Adresse de livraison :</strong> {reservation.address}</p>
        <p><strong className="text-white">Livraison :</strong> {reservation.deliveryTime || "10:00"} · <strong className="text-white">Retrait J+1 :</strong> {reservation.pickupTime || reservation.deliveryTime || "10:00"}</p>
        <p><strong className="text-white">Trajet :</strong> {duration(reservation.routeMinutes)} · frais de livraison/installation : {reservation.deliveryFee || 15} €</p>
        <p><strong className="text-white">État :</strong> {reservation.status === "confirmed" ? "Confirmée" : "En attente"}</p>
        <div className="rounded-2xl border border-white/10 bg-[#0f071e] p-4">
          <strong className="text-white">Paiement :</strong> <span className={reservation.paymentStatus === "paid" ? "text-emerald-300" : "text-amber-200"}>{reservation.paymentStatus === "paid" ? "Payé" : "Non payé"}</span>
          <div className="mt-3 flex flex-wrap gap-2"><button disabled={busy} onClick={() => updatePayment("paid")} className="rounded-xl bg-emerald-500/90 px-3 py-2 text-xs font-black">Marquer payée</button><button disabled={busy} onClick={() => updatePayment("unpaid")} className="rounded-xl border border-amber-300/40 px-3 py-2 text-xs font-black text-amber-100">Marquer non payée</button></div>
        </div>
        <div className="rounded-2xl border border-[#f0a0c0]/30 bg-[#f0a0c0]/10 p-4">
          <p><strong className="text-white">Caution :</strong> 300 € · <span className={reservation.depositStatus === "refunded" ? "text-emerald-300" : "text-amber-200"}>{reservation.depositStatus === "refunded" ? "Remboursée" : reservation.depositStatus === "held" ? "À rembourser" : reservation.depositStatus === "cheque_pending" ? "Chèque à recevoir à la livraison" : "En attente"}</span></p>
          <p className="mt-2 text-xs leading-5 text-white/60">Remboursement sous 14 jours maximum si rien n’est à déclarer. En cas de casse, jusqu’à 1 mois maximum le temps de chiffrer la réparation.</p>
          {reservation.depositStatus === "held" && <button disabled={busy} onClick={refundDeposit} className="mt-3 rounded-xl bg-[#D080A0] px-3 py-2 text-xs font-black disabled:opacity-50">Rembourser la caution</button>}
        </div>
        <button disabled={busy} onClick={() => { if (window.confirm("Annuler cette réservation et libérer la date ?")) onCancelReservation(reservation, "cancelled"); }} className="rounded-xl border border-red-300/40 px-3 py-3 text-xs font-black text-red-200">Annuler la réservation et libérer la date</button>
      </div> : <div className="mt-6 rounded-2xl border border-dashed border-white/15 p-5 text-sm text-white/60">{availability?.manual ? <>{`Date bloquée manuellement : ${availability.label || "Indisponible"}.`}<button onClick={() => { if (window.confirm("Débloquer cette date ?")) { onUnblock(availability); onClose(); } }} className="mt-4 block rounded-xl border border-[#f0a0c0]/40 px-3 py-2 text-xs font-black text-[#ffd4e4]">Débloquer la date</button></> : "Aucune demande de location pour cette date."}</div>}
      <p className="mt-6 text-xs text-white/40">Clique sur une autre date pour afficher sa fiche.</p>
    </div>
  </div>;
}
