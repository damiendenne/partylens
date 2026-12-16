"use client";

import { useEffect, useMemo, useState } from "react";
import { isActiveReservation } from "@/lib/reservations.mjs";
import { useRouter } from "next/navigation";
import { auth, db } from "@/lib/firebase";
import { onAuthStateChanged, sendEmailVerification, signOut } from "firebase/auth";
import { adminAccessStatus } from "@/lib/access.mjs";
import { collection, doc, onSnapshot } from "firebase/firestore";
import { CalendarDays, ChevronLeft, ChevronRight, Clock3, Download, LogOut, MapPin, Plus, Check, X, Loader2, Trash2 } from "lucide-react";
import { showConfirm } from "@/lib/dialogs";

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

  useEffect(() => onAuthStateChanged(auth, (current) => {
    if (!current || current.isAnonymous) {
      setUser(null);
      router.replace("/login?redirect=%2Fagenda");
      return;
    }
    setUser(current);
  }), [router]);

  return user ? <AgendaAccess key={user.uid} user={user} /> : <AgendaLoading />;
}

function AgendaLoading() {
  return <main className="min-h-screen grid place-items-center" role="status">
    <Loader2 className="animate-spin text-[#f0a0c0]" aria-hidden="true" />
    <span className="sr-only">Chargement de l’agenda…</span>
  </main>;
}

function AgendaAccess({ user }) {
  const [status, setStatus] = useState("checking");
  const [attempt, setAttempt] = useState(0);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    adminAccessStatus(user).then((result) => {
      if (active && auth.currentUser?.uid === user.uid) setStatus(result);
    });
    return () => { active = false; };
  }, [user, attempt]);

  useEffect(() => {
    if (status !== "verify") return;
    const refresh = () => {
      if (!document.hidden) setAttempt((value) => value + 1);
    };
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [status]);

  async function sendLink() {
    if (sending || auth.currentUser?.uid !== user.uid) return;
    setSending(true);
    setError("");
    try {
      auth.languageCode = "fr";
      try {
        await sendEmailVerification(user, { url: window.location.origin + "/agenda" });
      } catch (reason) {
        if (reason.code !== "auth/unauthorized-continue-uri") throw reason;
        await sendEmailVerification(user);
      }
      setSent(true);
    } catch (reason) {
      setError(reason.code === "auth/too-many-requests"
        ? "Trop de demandes. Utilise le dernier lien reçu ou réessaie un peu plus tard."
        : "L’envoi a échoué. Réessaie ou reconnecte-toi à ton compte.");
    } finally {
      setSending(false);
    }
  }

  if (status === "checking") return <AgendaLoading />;
  if (status === "allowed") return <RentalAgenda user={user} />;

  return <main className="grid min-h-[70vh] place-items-center p-5">
    <section className="w-full max-w-md rounded-3xl border border-white/15 bg-[var(--panel)] p-6 shadow-xl sm:p-8">
      <CalendarDays className="mb-4 text-[var(--highlight)]" size={32} aria-hidden="true" />
      <h1 className="text-2xl font-black">Agenda photobooth</h1>
      <p className="mt-2 text-sm text-[var(--muted)]">{user.email}</p>
      {status === "verify" && <>
        <p className="my-5" role="status">{sent
          ? "Lien envoyé. Ouvre l’e-mail de vérification, clique sur le lien puis reviens ici. Pense à vérifier tes courriers indésirables."
          : "Confirme ton adresse e-mail pour ouvrir l’agenda des locations."}</p>
        <button type="button" className="w-full rounded-xl bg-[#D080A0] p-3 font-bold disabled:opacity-60" disabled={sending} onClick={sendLink}>
          {sending ? "Envoi en cours…" : sent ? "Renvoyer le lien" : "Recevoir le lien de vérification"}
        </button>
        {error && <p className="mt-3 text-sm text-[var(--error)]" role="alert">{error}</p>}
      </>}
      {status === "denied" && <p className="mt-5">Ce compte n’a pas accès à l’agenda des locations.</p>}
      {status === "unavailable" && <p className="mt-5" role="alert">Impossible de vérifier ton accès pour le moment.</p>}
      {status !== "denied" && <button type="button" className="mt-3 w-full rounded-xl border border-white/20 p-3 font-bold" disabled={sending}
        onClick={() => { setStatus("checking"); setAttempt((value) => value + 1); }}>
        {status === "verify" ? "J’ai confirmé mon adresse" : "Réessayer"}
      </button>}
      <div className="mt-6 flex flex-wrap justify-between gap-3 text-sm font-bold text-[var(--highlight)]">
        <a href="/admin">Mon espace</a>
        <button type="button" onClick={() => signOut(auth)}>Changer de compte</button>
      </div>
    </section>
  </main>;
}

function RentalAgenda({ user }) {
  const router = useRouter();
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [availability, setAvailability] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [busy, setBusy] = useState("");
  const [readError, setReadError] = useState(false);
  const [slotsReady, setSlotsReady] = useState(false);
  const [bookingsReady, setBookingsReady] = useState(false);
  const [message, setMessage] = useState("");
  const [manualDate, setManualDate] = useState("");
  const [manualLabel, setManualLabel] = useState("Indisponible");
  const [bookingType, setBookingType] = useState("unavailable");
  const [manualBooking, setManualBooking] = useState({ name: "", email: "", phone: "", address: "", deliveryTime: "10:00", pickupTime: "10:00", paymentStatus: "unpaid" });
  const [selectedDate, setSelectedDate] = useState("");

  useEffect(() => {
    const failed = () => setReadError(true);
    const unavailability = onSnapshot(collection(db, "photoboothAvailability"), snap => {
      setAvailability(snap.docs.map(item => ({ id: item.id, ...item.data() })));
      setSlotsReady(true);
    }, failed);
    const unreservations = onSnapshot(collection(db, "photoboothReservations"), snap => {
      setReservations(snap.docs.map(item => ({ id: item.id, ...item.data() })).sort((a,b) => String(a.date).localeCompare(String(b.date))));
      setBookingsReady(true);
    }, failed);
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
    if (busy) return;
    if (status === "cancelled" && !(await showConfirm("Refuser cette demande et libérer la date ?"))) return;
    setBusy(reservation.id);
    try {
      const token = await user.getIdToken();
      const response = await fetch("/api/photobooth-reservation/status", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ reservationId: reservation.id, status }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Erreur");
      setMessage((status === "confirmed" ? "Réservation confirmée." : "Demande refusée et date libérée.") +
        (data.emailSent ? "" : " Aucun e-mail de confirmation envoyé."));
    } catch (error) { setMessage(error.message); }
    finally { setBusy(""); }
  };

  const addManualBlock = async (event) => {
    event.preventDefault();
    if (!manualDate || busy) return;
    setBusy("adding");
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
    } finally { setBusy(""); }
  };

  const removeManualBlock = async (item) => {
    if (busy || !(await showConfirm(`Supprimer cet élément et libérer le ${displayDate(item.date)} ?`))) return;
    setBusy(item.date);
    try {
      const token = await user.getIdToken();
      const response = await fetch("/api/photobooth-availability", { method: "DELETE", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ date: item.date, reservationId: item.reservationId || null }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "La date n’a pas pu être libérée.");
      setMessage("Date libérée.");
    } catch (error) { setMessage(error.message); }
    finally { setBusy(""); }
  };

  const removeConfirmedReservation = async (item) => {
    const action = item.manual ? "Supprimer cette location ajoutée manuellement et libérer la date ?" : "Annuler cette réservation et libérer la date ? Une confirmation sera tentée par e-mail. Cette action ne déclenche aucun remboursement.";
    if (busy || !(await showConfirm(action))) return;
    setBusy(item.id);
    try {
      const token = await user.getIdToken();
      const response = item.manual
        ? await fetch("/api/photobooth-availability", { method: "DELETE", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ date: item.date, reservationId: item.id }) })
        : await fetch("/api/photobooth-reservation/status", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ reservationId: item.id, status: "cancelled" }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "La suppression a échoué.");
      setMessage(item.manual ? "Location supprimée et date libérée." : `Réservation annulée et date libérée.${!data.emailSent ? " L’e-mail au client n’a pas pu être envoyé." : ""}`);
    } catch (error) { setMessage(error.message); }
    finally { setBusy(""); }
  };

  if (readError) return <main className="p-8" role="alert">Agenda indisponible. <button className="underline" onClick={() => location.reload()}>Réessayer</button></main>;
  if (!slotsReady || !bookingsReady) return <AgendaLoading />;

  return <main className="min-h-screen bg-[#0f071e] text-white px-4 py-5 sm:px-8 lg:px-12">
    <div className="mx-auto max-w-7xl">
      <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div><p className="text-xs font-black uppercase tracking-[0.3em] text-[#f0a0c0]">PartyLens · espace privé</p><h1 className="mt-2 text-3xl font-black sm:text-4xl">Agenda photobooth</h1><p className="mt-1 text-sm text-white/60">Demandes, réservations et organisation de tes livraisons.</p></div>
        <div className="flex gap-2"><button onClick={() => router.push("/admin")} className="rounded-xl border border-white/15 px-4 py-3 text-xs font-bold">Mon espace</button><button onClick={() => signOut(auth)} className="flex items-center gap-2 rounded-xl border border-white/15 px-4 py-3 text-xs font-bold"><LogOut size={15} /> Déconnexion</button></div>
      </header>
      {message && <div className="mb-5 rounded-2xl border border-[#f0a0c0]/40 bg-[#f0a0c0]/10 px-4 py-3 text-sm text-[#ffd4e4]">{message}<button aria-label="Fermer le message" className="float-right" onClick={() => setMessage("")}>×</button></div>}
      <div className="grid gap-6 lg:grid-cols-[1.25fr_0.75fr]">
        <section className="rounded-3xl border border-white/10 bg-[#170c2c] p-4 sm:p-6">
          <div className="mb-5 flex items-center justify-between"><button aria-label="Mois précédent" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))} className="rounded-xl border border-white/10 p-2"><ChevronLeft size={18} /></button><h2 className="text-xl font-black capitalize">{new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric" }).format(month)}</h2><button aria-label="Mois suivant" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))} className="rounded-xl border border-white/10 p-2"><ChevronRight size={18} /></button></div>
          <div className="grid grid-cols-7 gap-1 text-center sm:gap-2">
            {WEEKDAYS.map(day => <div key={day} className="pb-2 text-[11px] font-black uppercase text-white/60">{day}</div>)}
            {calendarDays.map((day, index) => {
              if (!day) return <div key={index} />;
              const id = dateId(day);
              const state = statusFor(id);
              const reservation = reservations.find(item => item.date === id && isActiveReservation(item));
              const label = reservation?.status === "awaiting_payment" ? "Paiement en cours"
                : reservation?.status === "confirmed" ? "Confirmée"
                : reservation ? "En attente" : state?.manual ? "Indisponible" : state ? "À vérifier" : "Libre";
              return (
                <button key={id} type="button" aria-label={displayDate(id) + ", " + label}
                  onClick={() => { setMessage(""); setSelectedDate(id); }}
                  className="min-h-12 rounded-lg border border-white/15 bg-[#0f071e] p-1 text-center sm:min-h-20 sm:p-2 sm:text-left">
                  <span className="flex flex-col items-center justify-between gap-1 sm:flex-row">
                    <span className="text-sm font-black">{day.getDate()}</span>
                    {(state || reservation) && <span className={state?.status === "pending" ? "h-2 w-2 rounded-full bg-amber-400" : "h-2 w-2 rounded-full bg-[#D080A0]"} />}
                  </span>
                  {(state || reservation) && <span className="mt-1 hidden text-[11px] leading-4 sm:block">
                    {label}{reservation && <><br />{reservation.deliveryTime || "10:00"}<br />{reservation.name}</>}
                  </span>}
                </button>
              );
            })}
          </div>
          <div className="mt-4 flex flex-wrap gap-4 text-xs text-white/60"><span><i className="mr-2 inline-block h-2.5 w-2.5 rounded-full bg-[#f0a0c0]" />Réservé</span><span><i className="mr-2 inline-block h-2.5 w-2.5 rounded-full bg-amber-300" />En attente</span><span><i className="mr-2 inline-block h-2.5 w-2.5 rounded-full bg-white/30" />Libre</span></div>
        </section>
        <section className="rounded-3xl border border-white/10 bg-[#170c2c] p-5"><div className="flex items-center gap-3"><CalendarDays className="text-[#f0a0c0]" /><div><h2 className="font-black">Ajouter une date</h2><p className="text-xs text-white/55">Indisponibilité personnelle ou location directe.</p></div></div><form onSubmit={addManualBlock} className="mt-5 grid gap-3"><input required aria-label="Date à ajouter" type="date" value={manualDate} onChange={(event) => setManualDate(event.target.value)} className="rounded-xl border border-white/10 bg-[#0f071e] px-4 py-3 text-white" /><div className="grid grid-cols-2 gap-2"><button type="button" onClick={() => setBookingType("unavailable")} className={`rounded-xl border px-3 py-3 text-xs font-black ${bookingType === "unavailable" ? "border-[#f0a0c0] bg-[#f0a0c0]/15 text-[#ffd4e4]" : "border-white/10 text-white/60"}`}>Indisponible</button><button type="button" onClick={() => setBookingType("rental")} className={`rounded-xl border px-3 py-3 text-xs font-black ${bookingType === "rental" ? "border-[#f0a0c0] bg-[#f0a0c0]/15 text-[#ffd4e4]" : "border-white/10 text-white/60"}`}>Louer</button></div>{bookingType === "unavailable" ? <input value={manualLabel} onChange={(event) => setManualLabel(event.target.value)} placeholder="Motif (ex. congé)" className="rounded-xl border border-white/10 bg-[#0f071e] px-4 py-3 text-white placeholder:text-white/35" /> : <div className="grid gap-3"><input required value={manualBooking.name} onChange={(event) => setManualBooking({ ...manualBooking, name: event.target.value })} placeholder="Nom du client" className="rounded-xl border border-white/10 bg-[#0f071e] px-4 py-3 text-white placeholder:text-white/35" /><input required type="email" value={manualBooking.email} onChange={(event) => setManualBooking({ ...manualBooking, email: event.target.value })} placeholder="E-mail" className="rounded-xl border border-white/10 bg-[#0f071e] px-4 py-3 text-white placeholder:text-white/35" /><input required type="tel" value={manualBooking.phone} onChange={(event) => setManualBooking({ ...manualBooking, phone: event.target.value })} placeholder="Téléphone" className="rounded-xl border border-white/10 bg-[#0f071e] px-4 py-3 text-white placeholder:text-white/35" /><textarea required value={manualBooking.address} onChange={(event) => setManualBooking({ ...manualBooking, address: event.target.value })} placeholder="Adresse complète de livraison" rows={3} className="rounded-xl border border-white/10 bg-[#0f071e] px-4 py-3 text-white placeholder:text-white/35" /><div className="grid grid-cols-2 gap-2"><label className="text-xs text-white/60">Livraison<input type="time" value={manualBooking.deliveryTime} onChange={(event) => setManualBooking({ ...manualBooking, deliveryTime: event.target.value })} className="mt-1 w-full rounded-xl border border-white/10 bg-[#0f071e] px-3 py-3 text-white" /></label><label className="text-xs text-white/60">Retrait J+1<input type="time" value={manualBooking.pickupTime} onChange={(event) => setManualBooking({ ...manualBooking, pickupTime: event.target.value })} className="mt-1 w-full rounded-xl border border-white/10 bg-[#0f071e] px-3 py-3 text-white" /></label></div><select aria-label="État du paiement" value={manualBooking.paymentStatus} onChange={(event) => setManualBooking({ ...manualBooking, paymentStatus: event.target.value })} className="rounded-xl border border-white/10 bg-[#0f071e] px-4 py-3 text-white"><option value="unpaid">Paiement non reçu</option><option value="paid">Déjà payé</option></select></div>}<button disabled={!!busy} className="flex items-center justify-center gap-2 rounded-xl bg-[#D080A0] px-4 py-3 text-sm font-black"><Plus size={16} /> {bookingType === "rental" ? "Ajouter la location" : "Bloquer la date"}</button></form></section>
      </div>
      <section className="mt-6 rounded-3xl border border-white/10 bg-[#170c2c] p-5 sm:p-6"><div className="mb-5 flex items-center justify-between"><div><h2 className="text-xl font-black">Demandes à traiter</h2><p className="text-sm text-white/55">Les paiements en ligne sont confirmés automatiquement. Les demandes ci-dessous nécessitent ta réponse.</p></div><span className="rounded-full bg-amber-300/15 px-3 py-1 text-xs font-black text-amber-200">{pending.length} en attente</span></div>{pending.length === 0 ? <p className="rounded-2xl border border-dashed border-white/15 p-6 text-center text-sm text-white/50">Aucune demande en attente.</p> : <div className="grid gap-4">{pending.map((item) => <ReservationCard key={item.id} item={item} busy={busy === item.id} onAction={processReservation} />)}</div>}</section>
       <section className="mt-6 rounded-3xl border border-white/10 bg-[#170c2c] p-5 sm:p-6"><h2 className="mb-4 text-xl font-black">Réservations confirmées</h2>{confirmed.length === 0 ? <p className="text-sm text-white/50">Ton agenda confirmé est vide.</p> : <div className="grid gap-3">{confirmed.map((item) => <div key={item.id} className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-[#0f071e] p-4 sm:flex-row sm:items-center sm:justify-between"><div><p className="font-black capitalize">{displayDate(item.date)}</p><p className="mt-1 text-sm text-white/65">{item.name} · livraison {item.deliveryTime || "10:00"}, retrait J+1 {item.pickupTime || item.deliveryTime || "10:00"} · paiement : {item.paymentStatus === "paid" ? "Payé" : "Non payé"}</p></div><div className="flex flex-wrap gap-2"><button type="button" onClick={() => calendarFile(item)} className="flex items-center justify-center gap-2 rounded-xl border border-[#f0a0c0]/50 px-3 py-2 text-xs font-bold text-[#ffd4e4]"><Download size={15} /> Ajouter à mon calendrier</button><button type="button" disabled={busy === item.id} onClick={() => removeConfirmedReservation(item)} className="flex items-center justify-center gap-2 rounded-xl border border-red-300/40 px-3 py-2 text-xs font-bold text-red-200 disabled:opacity-50" aria-label={item.manual ? "Supprimer cette location manuelle" : "Annuler cette réservation"}>{busy === item.id ? <Loader2 className="animate-spin" size={15} /> : <Trash2 size={15} />}{item.manual ? "Supprimer" : "Annuler"}</button></div></div>)}</div>}</section>
       {selectedDate && <DateDetails date={selectedDate} availability={statusFor(selectedDate)} reservations={reservations.filter((item) => item.date === selectedDate)} user={user} onClose={() => setSelectedDate("")} onMessage={setMessage} message={message} pendingAction={!!busy} onAction={processReservation} onRemove={removeConfirmedReservation} onUnblock={removeManualBlock} />}
    </div>
  </main>;
}

function ReservationCard({ item, busy, onAction }) {
  return <article className="rounded-2xl border border-amber-300/25 bg-[#0f071e] p-4"><div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between"><div><p className="text-lg font-black capitalize">{displayDate(item.date)}</p><div className="mt-3 grid gap-2 text-sm text-white/70 sm:grid-cols-2"><p><Clock3 className="mr-2 inline text-[#f0a0c0]" size={15} />Livraison {item.deliveryTime || "10:00"} · retrait J+1 {item.pickupTime || item.deliveryTime || "10:00"}</p><p><MapPin className="mr-2 inline text-[#f0a0c0]" size={15} />{item.address}</p><p>Client : <strong className="text-white">{item.name}</strong></p><p>Contact : {item.phone} · {item.email}</p><p>Trajet : {duration(item.routeMinutes)} · frais : {item.deliveryFee || 15} €</p><p>Options : {item.projector ? "Vidéoprojecteur" : "Sans vidéoprojecteur"}{item.printsQuantity ? ` · ${item.printsQuantity} impressions` : ""}</p></div></div><div className="flex shrink-0 gap-2"><button disabled={busy} onClick={() => onAction(item, "confirmed")} className="flex items-center gap-1 rounded-xl bg-emerald-500/90 px-3 py-2 text-xs font-black text-white disabled:opacity-50"><Check size={15} /> Accepter</button><button disabled={busy} onClick={() => onAction(item, "cancelled")} className="flex items-center gap-1 rounded-xl border border-red-300/40 px-3 py-2 text-xs font-black text-red-200 disabled:opacity-50"><X size={15} /> Refuser</button></div></div></article>;
}

function DateDetails({ date, availability, reservations, user, onClose, onMessage, message, pendingAction, onAction, onRemove, onUnblock }) {
  const [busy, setBusy] = useState(false);
  const reservation = reservations.find(isActiveReservation);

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
  const refundDeposit = async () => {
    if (await showConfirm("Confirmer le remboursement de la caution de 300 € ?")) {
      postReservationAction({ depositAction: "refund" }, "Caution remboursée.");
    }
  };

  return <div role="dialog" aria-modal="true" aria-label="Détails de la date" className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4" onClick={onClose}>
    <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-[#f0a0c0]/40 bg-[#170c2c] p-5 shadow-2xl sm:p-7" onClick={(event) => event.stopPropagation()}>
      <div className="flex items-start justify-between gap-4"><div><p className="text-xs font-black uppercase tracking-widest text-[#f0a0c0]">Détails de la date</p><h2 className="mt-2 text-2xl font-black capitalize">{displayDate(date)}</h2></div><button aria-label="Fermer la fiche" onClick={onClose} className="rounded-xl border border-white/15 px-3 py-2 text-xl">×</button></div>
      {message && <p role="status" className="my-4 font-bold">{message}</p>}
      {reservation?.status === "awaiting_payment" ? <div className="mt-6 grid gap-3">
        <p><strong>Paiement en cours</strong> · {reservation.name}</p>
        <p>La date est retenue pendant le paiement Stripe. Elle sera confirmée après paiement ou libérée à l’expiration de la session.</p>
      </div> : reservation ? <div className="mt-6 grid gap-3 text-sm text-white/75">
        <p><strong className="text-white">Client :</strong> {reservation.name}</p>
        <p><strong className="text-white">E-mail :</strong> <a className="text-[#ffd4e4]" href={`mailto:${reservation.email}`}>{reservation.email}</a></p>
        <p><strong className="text-white">Téléphone :</strong> <a className="text-[#ffd4e4]" href={`tel:${reservation.phone}`}>{reservation.phone}</a></p>
        <p><strong className="text-white">Adresse de livraison :</strong> {reservation.address}</p>
        <p><strong className="text-white">Livraison :</strong> {reservation.deliveryTime || "10:00"} · <strong className="text-white">Retrait J+1 :</strong> {reservation.pickupTime || reservation.deliveryTime || "10:00"}</p>
        <p><strong className="text-white">Trajet :</strong> {duration(reservation.routeMinutes)} · frais de livraison/installation : {reservation.deliveryFee || 15} €</p>
        <p><strong className="text-white">État :</strong> {reservation.status === "confirmed" ? "Confirmée" : "En attente"}</p>
        {reservation.status === "pending" ? <>
          <button disabled={pendingAction} onClick={() => onAction(reservation, "confirmed")} className="rounded-xl bg-[#D080A0] p-3 font-bold">Accepter la demande</button>
          <button disabled={pendingAction} onClick={() => onAction(reservation, "cancelled")} className="rounded-xl border p-3">Refuser et libérer la date</button>
        </> : <>
        <div className="rounded-2xl border border-white/10 bg-[#0f071e] p-4">
          <strong className="text-white">Paiement :</strong> <span className={reservation.paymentStatus === "paid" ? "text-emerald-300" : "text-amber-200"}>{reservation.paymentStatus === "paid" ? "Payé" : "Non payé"}</span>
          {!reservation.paymentSessionId && <div className="mt-3 flex flex-wrap gap-2"><button disabled={busy || pendingAction || reservation.paymentStatus === "paid"} onClick={() => updatePayment("paid")} className="rounded-xl bg-emerald-500/90 px-3 py-2 text-xs font-black">Marquer payée</button><button disabled={busy || pendingAction || reservation.paymentStatus === "unpaid"} onClick={() => updatePayment("unpaid")} className="rounded-xl border border-amber-300/40 px-3 py-2 text-xs font-black text-amber-100">Marquer non payée</button></div>}
        </div>
        <div className="rounded-2xl border border-[#f0a0c0]/30 bg-[#f0a0c0]/10 p-4">
          <p><strong className="text-white">Caution :</strong> 300 € · <span className={reservation.depositStatus === "refunded" ? "text-emerald-300" : "text-amber-200"}>{reservation.depositStatus === "refunded" ? "Remboursée" : reservation.depositStatus === "held" ? "À rembourser" : reservation.depositStatus === "cheque_pending" ? "Chèque à recevoir à la livraison" : "En attente"}</span></p>
          <p className="mt-2 text-xs leading-5 text-white/60">Remboursement sous 14 jours maximum si rien n’est à déclarer. En cas de casse, jusqu’à 1 mois maximum le temps de chiffrer la réparation.</p>
          {reservation.depositStatus === "held" && <button disabled={busy || pendingAction} onClick={refundDeposit} className="mt-3 rounded-xl bg-[#D080A0] px-3 py-2 text-xs font-black disabled:opacity-50">Rembourser la caution</button>}
        </div>
        <button disabled={busy || pendingAction} onClick={() => onRemove(reservation)} className="rounded-xl border border-red-300/40 px-3 py-3 text-xs font-black text-red-200">
          {reservation.manual ? "Supprimer la location" : "Annuler la réservation et libérer la date"}
        </button>
        </>}
      </div> : <div className="mt-6 rounded-2xl border border-dashed border-white/15 p-5 text-sm text-white/60">
        {availability ? <>
          <p>{availability.manual ? availability.label || "Indisponible" : "Date bloquée sans réservation active."}</p>
          <button disabled={pendingAction} onClick={() => onUnblock(availability)} className="mt-4 block rounded-xl border border-[#f0a0c0]/40 px-3 py-2 text-xs font-black">Débloquer la date</button>
        </> : "Aucune demande de location pour cette date."}
      </div>}
      <p className="mt-6 text-xs text-white/40">Clique sur une autre date pour afficher sa fiche.</p>
    </div>
  </div>;
}
