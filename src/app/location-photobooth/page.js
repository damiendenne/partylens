"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { collection, onSnapshot } from "firebase/firestore";
import { createUserWithEmailAndPassword, onAuthStateChanged, signInWithEmailAndPassword, updateProfile } from "firebase/auth";
import { ArrowLeft, ArrowRight, CalendarDays, Check, ChevronLeft, ChevronRight, Clock3, Projector, ShieldCheck, Sparkles, Usb } from "lucide-react";
import { auth, db } from "@/lib/firebase";
import { jsPDF } from "jspdf";

const MONTHS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const WEEKDAYS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];
const RENTAL_PRICE = 159;
const dateKey = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const displayDate = (key) => new Date(`${key}T12:00:00`).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
const formatDuration = (minutes) => `${Math.floor(minutes / 60) ? `${Math.floor(minutes / 60)} h ` : ""}${minutes % 60 ? `${minutes % 60} min` : ""}`.trim() || "0 min";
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
  const [step, setRawStep] = useState(1);
  const [month, setMonth] = useState(() => { const now = new Date(); return new Date(now.getFullYear(), now.getMonth(), 1); });
  const [availability, setAvailability] = useState({});
  const [selectedDate, setSelectedDate] = useState("");
  const [form, setForm] = useState({ name: "", email: "", phone: "", address: "", deliveryTime: "10:00", pickupTime: "10:00", projector: false, printsQuantity: 0, depositPaymentMethod: "card" });
  const [suggestions, setSuggestions] = useState([]);
  const [route, setRoute] = useState(null);
  const [loadingRoute, setLoadingRoute] = useState(false);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState("");
  const [account, setAccount] = useState(null);
  const [authMode, setAuthMode] = useState("login");
  const [authForm, setAuthForm] = useState({ name: "", email: "", password: "" });
  const [authLoading, setAuthLoading] = useState(false);
  const [contract, setContract] = useState({ typedName: "", accepted: false, code: "", challengeId: "", token: "", ip: "", codeSent: false, loading: false, url: "" });
  const signatureCanvas = useRef(null);
  const drawingSignature = useRef(false);
  const setStep = (value) => setRawStep(value === 2 ? 1.5 : value);
  const progressStep = step === 1.5 ? 2 : step === 2 ? 3 : step === 3 ? 4 : step === 5 ? 5 : step === 6 ? 6 : 1;

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("auth_return") === "1") {
      setRawStep(2);
      window.history.replaceState({}, document.title, window.location.pathname);
    } else if (params.get("payment") === "success") {
      if (params.get("date")) setSelectedDate(params.get("date"));
      setRawStep(6);
      setMessage("");
      window.history.replaceState({}, document.title, window.location.pathname);
    } else if (params.get("payment") === "cancelled") {
      setMessage("Le paiement a été annulé. La date reste disponible.");
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, []);

  useEffect(() => onAuthStateChanged(auth, setAccount), []);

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
  const rentalTotal = RENTAL_PRICE + deliveryFee + (form.projector ? 50 : 0) + printsFee;
  const caution = 300;
  const total = rentalTotal + (form.depositPaymentMethod === "card" ? caution : 0);
  const setField = (field, value) => setForm((current) => ({ ...current, [field]: value }));
  const handleAccount = async (event) => {
    event.preventDefault();
    setAuthLoading(true); setMessage("");
    try {
      const credential = authMode === "login"
        ? await signInWithEmailAndPassword(auth, authForm.email.trim(), authForm.password)
        : await createUserWithEmailAndPassword(auth, authForm.email.trim(), authForm.password);
      if (authMode === "register" && authForm.name.trim()) await updateProfile(credential.user, { displayName: authForm.name.trim() });
      setAccount(credential.user); setRawStep(2);
    } catch (error) {
      setMessage(error.code === "auth/invalid-credential" ? "E-mail ou mot de passe incorrect." : error.code === "auth/email-already-in-use" ? "Cette adresse possède déjà un compte. Choisis Connexion." : "Impossible de créer la connexion. Vérifie les informations.");
    } finally { setAuthLoading(false); }
  };

  const chooseDate = (key) => { setSelectedDate(key); setMessage(""); setStep(3); window.scrollTo({ top: 0, behavior: "smooth" }); };

  const calculateRoute = async (event) => {
    event.preventDefault();
    setMessage("");
    if (!form.address.trim()) { setMessage("Indique l’adresse complète de l’événement."); return; }
    if (form.deliveryTime !== form.pickupTime) { setMessage("Pour une location de 24 heures, l’heure de retrait doit être la même que l’heure de livraison."); return; }
    setLoadingRoute(true);
    try {
      const response = await fetch("/api/photobooth-distance", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ address: form.address.trim() }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Impossible de calculer le trajet.");
      setRoute(data);
    } catch (error) { setRoute(null); setMessage(error.message); }
    finally { setLoadingRoute(false); }
  };

  const reserveDate = () => {
    if (!route || route.minutes > 90) return;
    if (!form.name.trim() || !form.email.trim() || !form.phone.trim()) { setMessage("Renseigne ton nom, ton e-mail et ton téléphone."); return; }
    setMessage("");
    setStep(5);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const sendContractCode = async () => {
    setContract((current) => ({ ...current, loading: true })); setMessage("");
    try {
      const response = await fetch("/api/photobooth-contract-code", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "send", email: form.email }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Impossible d’envoyer le code.");
      setContract((current) => ({ ...current, challengeId: data.challengeId, codeSent: true }));
      setMessage("Le code de validation a été envoyé par e-mail.");
    } catch (error) { setMessage(error.message); }
    finally { setContract((current) => ({ ...current, loading: false })); }
  };

  const verifyContractCode = async () => {
    setContract((current) => ({ ...current, loading: true })); setMessage("");
    try {
      const response = await fetch("/api/photobooth-contract-code", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "verify", email: form.email, challengeId: contract.challengeId, code: contract.code }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Code incorrect.");
      setContract((current) => ({ ...current, token: data.contractToken, ip: data.ipAddress }));
      setMessage("Contrat validé par code e-mail.");
    } catch (error) { setMessage(error.message); }
    finally { setContract((current) => ({ ...current, loading: false })); }
  };

  const buildContractPdf = () => {
    const pdf = new jsPDF();
    const lines = [
      "CONTRAT DE LOCATION PHOTOBOOTH — PARTY LENS", "", "1. IDENTIFICATION DES PARTIES", "Loueur : PartyLens France, micro-entreprise exploitée par Damien Denne", "SIRET : 10456039600012 — 30 Trouhel, 44460 Fégréac, France", "contact@partylens.fr — 07 87 01 60 77", "Assurance responsabilité civile professionnelle : Pacifica, contrat n° 000010669546906", "TVA non applicable, article 293 B du CGI.", "", `Client : ${form.name}`, `E-mail : ${form.email}`, `Téléphone : ${form.phone}`, `Adresse de livraison : ${form.address}`, "", "2. OBJET DU CONTRAT", "Le présent contrat porte sur la location, la livraison, l’installation et la récupération d’un photobooth numérique PartyLens et des options choisies par le client. Il est conclu pour l’événement et la date indiqués ci-dessous.", "", "3. DATE, DURÉE ET HORAIRES", `Date : ${displayDate(selectedDate)}`, `Livraison et installation : ${form.deliveryTime}`, `Retrait : le lendemain à ${form.pickupTime}`, `Durée : 24 heures à compter de la livraison`, `Temps de trajet estimé : ${formatDuration(route?.minutes || 0)}`, "Toute modification d’horaire doit être acceptée par PartyLens. Les deux horaires sont normalement identiques afin de respecter la durée de 24 heures.", "", "4. MATÉRIEL ET OPTIONS", "Le matériel doit rester à l’adresse de livraison et être utilisé conformément aux instructions de PartyLens. Le client ne peut ni le prêter, ni le déplacer, ni le sous-louer.", `Location photobooth 24 h : 159 €`, `Livraison, installation et trajet : ${deliveryFee} €`, `Vidéoprojecteur : ${form.projector ? "Oui — 50 €" : "Non"}`, `Impressions différées livrées à domicile : ${form.printsQuantity || 0} photo(s)`, `Total de la location hors caution : ${rentalTotal.toFixed(2)} €`, "", "5. PRIX, PAIEMENT ET RÉSERVATION", "Le paiement intégral du prix est exigé avant la confirmation définitive de la réservation. La date n’est définitivement réservée qu’après validation du contrat et paiement accepté. Les frais de livraison et d’installation sont obligatoires.", "", "6. CAUTION", `La caution est fixée à 300 €. Mode choisi : ${form.depositPaymentMethod === "card" ? "carte bancaire" : "chèque remis lors de la livraison"}.`, "La caution est remboursée sous 14 jours maximum si aucun dommage n’est constaté. En cas de dommage nécessitant une évaluation ou une réparation, le remboursement peut intervenir dans un délai maximal d’un mois.", "", "7. RETARD, PERTE ET DÉGRADATION", "Tout retard de restitution non expressément accepté par le livreur entraîne une facturation supplémentaire de 159 € par tranche de 24 heures commencée. Cette facturation ne s’applique pas lorsque l’impossibilité de restitution est confirmée par le livreur.", "En cas de perte ou de vol du matériel, la caution est conservée. En cas de casse irréparable, la caution est conservée. En cas de casse réparable, le montant retenu est limité au coût justifié de la réparation. Si le coût dépasse la caution, PartyLens peut demander le complément correspondant au préjudice réellement subi.", "", "8. OBLIGATIONS DU CLIENT", "Le client s’engage à fournir une adresse exacte, garantir un accès sécurisé au lieu, protéger le matériel contre l’eau, le feu, les chocs, le vol et les déplacements non autorisés, et signaler immédiatement tout incident. Le client répond des dommages causés par lui-même, ses invités ou toute personne présente sur le lieu de l’événement.", "", "9. ANNULATION", "Toute demande d’annulation doit être envoyée par e-mail à contact@partylens.fr. Si l’annulation intervient avant l’arrivée du livreur, le prix est remboursé selon les conditions de la commande, sous réserve des sommes déjà engagées. Si le livreur est arrivé à l’adresse, les frais de livraison et d’installation ne sont pas remboursés ; le solde éventuel est traité selon les conditions applicables.", "", "10. RESPONSABILITÉ ET FORCE MAJEURE", "PartyLens met en œuvre les moyens raisonnables pour assurer la livraison et le fonctionnement du matériel. Sa responsabilité ne peut être engagée pour une interruption due à un événement imprévisible et irrésistible, à une panne de réseau, à une restriction du lieu, à un comportement d’un invité ou à un cas de force majeure. Cette clause ne limite pas les droits impératifs du consommateur.", "", "11. DONNÉES PERSONNELLES", "Les données nécessaires à la réservation, au paiement, à la livraison, à la signature et à la gestion des litiges sont traitées par PartyLens. Le client peut exercer ses droits en écrivant à contact@partylens.fr. Les données de preuve du contrat peuvent être conservées pendant la durée nécessaire à la relation contractuelle et à la défense des droits de PartyLens.", "", "12. RÉTRACTATION ET INFORMATIONS PRÉCONTRACTUELLES", "Le client reconnaît avoir reçu les informations relatives au prix, aux caractéristiques essentielles, à l’identité du professionnel, aux modalités d’annulation, à la caution et aux règles de rétractation applicables aux prestations réservées à une date déterminée, conformément au Code de la consommation.", "", "13. RÈGLEMENT DES LITIGES ET MÉDIATION", "Après une réclamation écrite adressée à PartyLens, le client peut saisir gratuitement le médiateur de la consommation compétent : AMBO — Association de Médiateurs Bretagne Ouest, 112 Rue Colbert – B37, 56100 Lorient, mediation@ambo.bzh, 06 71 90 24 25, https://www.mediation-consommation.ambo.bzh/.", "", "14. SIGNATURE ÉLECTRONIQUE", "Le client reconnaît que la saisie de son nom, la signature dessinée, l’acceptation des documents, la validation par code envoyé à son adresse e-mail, l’adresse IP, la date et l’heure constituent les éléments de preuve de son consentement au présent contrat.", "Le client déclare avoir lu et accepté le présent contrat, les CGU, les CGV et les mentions légales de PartyLens.", "", `Signé électroniquement par : ${contract.typedName}`, `Code e-mail vérifié — IP : ${contract.ip || "non disponible"}`, `Date et heure de signature : ${new Date().toLocaleString("fr-FR")}`
    ];
    lines.splice(lines.indexOf("9. ANNULATION"), 0, "RAPPEL DE SÉCURITÉ — RESPONSABILITÉ DU CLIENT", "Aucune nourriture, boisson ou substance liquide ne doit être posée, déposée ou consommée à proximité immédiate du photobooth, de l’iPad, du vidéoprojecteur ou de tout autre matériel PartyLens. Le client est responsable de toute dégradation, perte ou détérioration causée par lui-même, ses invités ou toute personne présente sur le lieu de l’événement, notamment en cas de non-respect de cette interdiction.", "");
    let y = 18;
    pdf.setFont("helvetica", "bold"); pdf.setFontSize(15); pdf.text(lines[0], 15, y); y += 12;
    pdf.setFont("helvetica", "normal"); pdf.setFontSize(9);
    lines.slice(1).forEach((line) => { const wrapped = pdf.splitTextToSize(line, 180); if (y + wrapped.length * 5 > 280) { pdf.addPage(); y = 18; } pdf.text(wrapped, 15, y); y += wrapped.length * 5 + 2; });
    if (signatureCanvas.current) { const image = signatureCanvas.current.toDataURL("image/png"); if (y > 245) { pdf.addPage(); y = 18; } pdf.setFont("helvetica", "bold"); pdf.text("Signature dessinée :", 15, y); pdf.addImage(image, "PNG", 15, y + 3, 70, 25); }
    const blobUrl = URL.createObjectURL(pdf.output("blob"));
    setContract((current) => ({ ...current, url: blobUrl }));
    window.open(blobUrl, "_blank", "noopener,noreferrer");
    return blobUrl;
  };

  const startSignature = (event) => { const canvas = signatureCanvas.current; if (!canvas) return; drawingSignature.current = true; const rect = canvas.getBoundingClientRect(); const context = canvas.getContext("2d"); context.beginPath(); context.moveTo((event.clientX - rect.left) * (canvas.width / rect.width), (event.clientY - rect.top) * (canvas.height / rect.height)); };
  const drawSignature = (event) => { if (!drawingSignature.current) return; const canvas = signatureCanvas.current; const rect = canvas.getBoundingClientRect(); const context = canvas.getContext("2d"); context.lineWidth = 2; context.lineCap = "round"; context.strokeStyle = "#D080A0"; context.lineTo((event.clientX - rect.left) * (canvas.width / rect.width), (event.clientY - rect.top) * (canvas.height / rect.height)); context.stroke(); };
  const endSignature = () => { drawingSignature.current = false; };
  const clearSignature = () => { const canvas = signatureCanvas.current; if (canvas) canvas.getContext("2d").clearRect(0, 0, canvas.width, canvas.height); };

  const payAfterContract = async () => {
    if (!contract.typedName.trim() || !contract.accepted || !contract.token || !signatureCanvas.current) { setMessage("Signe le contrat, accepte les documents légaux et valide le code e-mail."); return; }
    setSending(true); setMessage("");
    try {
      const response = await fetch("/api/checkout", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ purchaseType: "photobooth_rental", date: selectedDate, ...form, routeMinutes: route.minutes, distanceMeters: route.distanceMeters, deliveryFee, total, contractToken: contract.token, contractName: contract.typedName, contractIp: contract.ip, contractAccepted: true, contractSignature: signatureCanvas.current.toDataURL("image/png") }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "La page de paiement n’a pas pu être ouverte.");
      setStep(6); window.location.href = data.url;
    } catch (error) { setMessage(error.message); }
    finally { setSending(false); }
  };

  const exceptionalMail = () => {
    const subject = encodeURIComponent(`Demande de dérogation photobooth — ${selectedDate}`);
    const body = encodeURIComponent(`Bonjour,\n\nJe souhaite louer le photobooth pour le ${displayDate(selectedDate)}.\n\nAdresse complète de livraison :\n${form.address}\n\nLe trajet est estimé à ${route ? formatDuration(route.minutes) : "plus de 1 h 30"}. Pouvez-vous analyser la possibilité d’une dérogation ?\n\nLivraison souhaitée : ${form.deliveryTime}\nRetrait souhaité : le lendemain à ${form.pickupTime}\n\nNom : ${form.name}\nE-mail : ${form.email}\nTéléphone : ${form.phone}`);
    window.location.href = `mailto:contact@partylens.fr?subject=${subject}&body=${body}`;
  };

  const priceCards = [["Frais de trajet 0 à 30 min", "+15 €"], ["Frais de trajet 31 à 60 min", "+30 €"], ["Frais de trajet 61 à 90 min", "+45 €"], ["Caution remboursable (14 j / 1 mois si casse)", "300 €"]];
  const timeOptions = Array.from({ length: 28 }, (_, index) => `${String(8 + Math.floor(index / 2)).padStart(2, "0")}:${index % 2 ? "30" : "00"}`);

  return <main className="min-h-screen bg-[#0f071e] text-white">
    <section className="relative overflow-hidden px-6 pb-14 pt-10 sm:px-10 lg:px-16"><div className="pointer-events-none absolute -left-32 top-20 h-80 w-80 rounded-full bg-[#D080A0]/20 blur-3xl" /><div className="relative mx-auto max-w-6xl"><div className="mb-12 flex items-center justify-between gap-4"><div className="text-xs font-black uppercase tracking-[0.3em] text-[#D080A0]">PartyLens · Location photobooth</div><Link href="/" className="rounded-full border border-white/15 px-4 py-2 text-xs font-bold text-white/75">Retour au site</Link></div><div className="grid items-center gap-10 lg:grid-cols-[1.05fr_0.95fr]"><div><p className="mb-4 inline-flex items-center gap-2 rounded-full border border-[#D080A0]/50 bg-[#D080A0]/10 px-4 py-2 text-xs font-black uppercase tracking-wider text-[#f0a0c0]"><Sparkles size={15} /> Photobooth numérique</p><h1 className="max-w-3xl text-4xl font-black uppercase leading-[0.95] sm:text-6xl">Réservez votre date, <span className="text-[#f0a0c0]">simplement.</span></h1><p className="mt-6 max-w-2xl text-base leading-7 text-white/70">La location dure 24 heures : livraison à l’heure choisie, puis retrait le lendemain à la même heure.</p></div><Box className="border-[#D080A0]/40"><p className="text-xs font-black uppercase tracking-widest text-[#f0a0c0]">Prix fixe de location</p><p className="mt-2 text-6xl font-black">159 €</p><p className="mt-2 text-sm text-white/60">pour la location numérique de 24 heures</p><div className="mt-6 space-y-3 text-sm text-white/80"><p className="flex items-center gap-3"><Check className="text-[#f0a0c0]" size={18} /> Livraison et installation obligatoires</p><p className="flex items-center gap-3"><Check className="text-[#f0a0c0]" size={18} /> Clé USB offerte</p><p className="flex items-center gap-3"><Check className="text-[#f0a0c0]" size={18} /> Zone habituelle : trajet jusqu’à 1 h 30</p><p className="text-xs leading-5 text-white/55">Au-delà, une dérogation peut être demandée et analysée par le livreur.</p></div></Box></div></div></section>
    <section className="border-y border-white/10 bg-white/[0.03] px-6 py-10 sm:px-10 lg:px-16"><div className="mx-auto max-w-6xl"><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">{[[1, "Prix fixe", "159 € pour 24 h"], [2, "Connexion", "Compte PartyLens"], [3, "Date", "Calendrier"], [4, "Adresse", "Trajet et horaires"], [5, "Contrat", "Signature électronique"], [6, "Paiement", "Stripe sécurisé"]].map(([number, title, text]) => <div key={number} className={`rounded-2xl border p-5 ${progressStep === number ? "border-[#D080A0] bg-[#D080A0]/10" : "border-white/10 bg-[#170c2c]"}`}><p className="text-xs font-black uppercase tracking-widest text-[#f0a0c0]">Étape {number}</p><p className="mt-2 text-lg font-black uppercase">{title}</p><p className="mt-1 text-sm text-white/55">{text}</p></div>)}</div></div></section>
    <section className="px-6 py-14 sm:px-10 lg:px-16"><div className="mx-auto max-w-6xl">
      {step === 1 && <div className="grid gap-8 lg:grid-cols-[1fr_0.85fr]"><Box><p className="text-xs font-black uppercase tracking-[0.3em] text-[#D080A0]">Étape 1</p><h2 className="mt-3 text-3xl font-black uppercase">Location 24 heures</h2><p className="mt-4 text-sm leading-6 text-white/65">Le prix de location est fixe : <strong className="text-white">159 € pour 24 heures</strong>. Les frais de trajet, livraison et installation sont calculés après l’adresse.</p><div className="mt-8 rounded-3xl border border-[#D080A0]/40 bg-[#D080A0]/10 p-7"><p className="text-sm font-black uppercase text-[#f0a0c0]">Location photobooth numérique</p><p className="mt-2 text-5xl font-black">159 €</p><p className="mt-3 text-sm text-white/65">Livraison à l’heure choisie, retrait le lendemain à la même heure.</p></div><button onClick={() => setStep(2)} className="mt-7 inline-flex items-center gap-2 rounded-xl bg-[#D080A0] px-5 py-3 text-xs font-black uppercase">Continuer <ArrowRight size={16} /></button></Box><Box className="bg-[#170c2c]"><h3 className="text-xl font-black uppercase">Inclus dans la location</h3><div className="mt-6 space-y-4 text-sm text-white/75">{["Demandes musicales", "Demandes karaoké", "Galerie photos et diaporama", "Livre d’or numérique", "Photos numériques illimitées", "Clé USB offerte"].map((item) => <p key={item} className="flex items-center gap-3"><Check className="text-[#f0a0c0]" size={18} />{item}</p>)}</div><div className="mt-7 grid gap-3 sm:grid-cols-3">{priceCards.map(([label, price]) => <div key={label} className="rounded-xl border border-white/10 p-3"><p className="text-[11px] font-black uppercase text-white/50">{label}</p><p className="mt-1 font-black text-[#f0a0c0]">{price}</p></div>)}</div></Box></div>}
      {step === 1.5 && <Box className="mx-auto max-w-xl"><p className="text-xs font-black uppercase tracking-[0.3em] text-[#D080A0]">Étape 2</p><h2 className="mt-3 text-3xl font-black uppercase">Connexion ou inscription</h2><p className="mt-3 text-sm leading-6 text-white/60">Pour garder la même expérience PartyLens, utilise la page officielle de connexion ou d’inscription. Après connexion, tu reviendras automatiquement ici pour choisir ta date.</p><a href={`/login?redirect=${encodeURIComponent("/location-photobooth?auth_return=1")}`} className="mt-7 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#D080A0] px-5 py-4 text-xs font-black uppercase">Ouvrir la connexion PartyLens <ArrowRight size={16} /></a><button onClick={() => setStep(1)} className="mt-6 inline-flex items-center gap-2 text-xs font-black uppercase text-white/55"><ArrowLeft size={16} /> Retour</button></Box>}
      {step === 2 && <Box><div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-black uppercase tracking-[0.3em] text-[#D080A0]">Étape 3</p><h2 className="mt-3 text-3xl font-black uppercase">Réserver une date</h2><p className="mt-3 text-sm text-white/60">Clique sur une date disponible pour continuer.</p></div><button onClick={() => setStep(1)} className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-4 py-3 text-xs font-black uppercase"><ArrowLeft size={16} /> Retour</button></div><div className="mt-8 rounded-3xl border border-white/10 bg-[#0f071e] p-4 sm:p-6"><div className="mb-6 flex items-center justify-between gap-4"><button aria-label="Mois précédent" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))} className="rounded-xl border border-white/10 p-3 hover:border-[#D080A0]"><ChevronLeft size={18} /></button><h3 className="text-xl font-black capitalize">{MONTHS[month.getMonth()]} {month.getFullYear()}</h3><button aria-label="Mois suivant" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))} className="rounded-xl border border-white/10 p-3 hover:border-[#D080A0]"><ChevronRight size={18} /></button></div><div className="grid grid-cols-7 gap-2 text-center text-[10px] font-black uppercase text-white/40">{WEEKDAYS.map((day) => <div key={day}>{day}</div>)}{days.map((date, index) => { if (!date) return <div key={`empty-${index}`} />; const key = dateKey(date); const status = availability[key]; const past = key < todayKey; const dateState = past ? "reserved" : status === "pending" ? "pending" : ["reserved", "blocked", "unavailable"].includes(status) ? "reserved" : "available"; const unavailable = dateState !== "available"; return <button key={key} type="button" disabled={unavailable} onClick={() => chooseDate(key)} data-photobooth-calendar-state={dateState} style={{ backgroundColor: dateState === "reserved" ? "#dc2626" : dateState === "pending" ? "#f97316" : "#16a34a", borderColor: dateState === "reserved" ? "#f87171" : dateState === "pending" ? "#fdba74" : "#86efac", color: "#ffffff" }} className="relative min-h-12 overflow-hidden rounded-xl border text-sm font-bold transition hover:brightness-110">{date.getDate()}</button>; })}</div><div className="mt-6 flex flex-wrap gap-4 text-xs text-white/60"><span>🟢 Disponible — cliquable</span><span>🟠 En attente</span><span>🔴 Réservée</span></div></div></Box>}
      {step === 3 && <div className="grid gap-8 lg:grid-cols-[1fr_0.75fr]"><Box><div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-black uppercase tracking-[0.3em] text-[#D080A0]">Étape 4</p><h2 className="mt-3 text-3xl font-black uppercase">Adresse et horaires</h2><p className="mt-3 text-sm text-white/60">Date choisie : <strong className="text-white">{displayDate(selectedDate)}</strong></p></div><button onClick={() => setStep(2)} className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-4 py-3 text-xs font-black uppercase"><ArrowLeft size={16} /> Changer</button></div><form onSubmit={calculateRoute} className="mt-8 space-y-4"><input value={form.name} onChange={(event) => setField("name", event.target.value)} placeholder="Nom et prénom" className="w-full rounded-xl border border-white/15 bg-white/[0.06] p-4 text-sm text-white outline-none focus:border-[#D080A0]" /><input type="email" value={form.email} onChange={(event) => setField("email", event.target.value)} placeholder="E-mail" className="w-full rounded-xl border border-white/15 bg-white/[0.06] p-4 text-sm text-white outline-none focus:border-[#D080A0]" /><input value={form.phone} onChange={(event) => setField("phone", event.target.value)} placeholder="Téléphone" className="w-full rounded-xl border border-white/15 bg-white/[0.06] p-4 text-sm text-white outline-none focus:border-[#D080A0]" /><div className="relative"><textarea required value={form.address} onChange={(event) => setField("address", event.target.value)} placeholder="Adresse complète de livraison : rue, code postal, ville" className="h-28 w-full rounded-xl border border-white/15 bg-white/[0.06] p-4 text-sm text-white outline-none focus:border-[#D080A0]" />{suggestions.length > 0 && <div className="absolute left-0 right-0 top-full z-20 overflow-hidden rounded-xl border border-[#D080A0]/40 bg-[#170c2c] shadow-2xl">{suggestions.map((suggestion) => <button key={suggestion} type="button" onClick={() => { setField("address", suggestion); setSuggestions([]); }} className="block w-full border-b border-white/10 px-4 py-3 text-left text-sm text-white/80 hover:bg-[#D080A0]/20">{suggestion}</button>)}</div>}</div><p className="text-xs leading-5 text-white/50">Commence à écrire pour obtenir des propositions automatiques. Si aucune adresse ne convient, tu peux saisir l’adresse manuellement.</p><div className="grid gap-3 sm:grid-cols-2"><label className="rounded-xl border border-white/10 bg-white/[0.04] p-4 text-sm"><span className="flex items-center gap-3 font-bold"><Clock3 size={17} className="text-[#f0a0c0]" /> Heure de livraison</span><select value={form.deliveryTime} onChange={(event) => setField("deliveryTime", event.target.value)} className="mt-3 w-full rounded-lg border border-white/10 bg-[#0f071e] p-2 text-white"><option value="">Choisir une heure</option>{timeOptions.map((time) => <option key={`delivery-${time}`} value={time}>{time}</option>)}</select></label><label className="rounded-xl border border-white/10 bg-white/[0.04] p-4 text-sm"><span className="flex items-center gap-3 font-bold"><Clock3 size={17} className="text-[#f0a0c0]" /> Heure de retrait (J+1)</span><select value={form.pickupTime} onChange={(event) => setField("pickupTime", event.target.value)} className="mt-3 w-full rounded-lg border border-white/10 bg-[#0f071e] p-2 text-white"><option value="">Choisir une heure</option>{timeOptions.map((time) => <option key={`pickup-${time}`} value={time}>{time}</option>)}</select></label></div><p className="text-xs leading-5 text-white/55">La location est calculée par tranche de 24 heures : livraison le {form.deliveryTime || "..."}, retrait le lendemain à {form.pickupTime || "..."}. Les deux heures doivent être identiques.</p><div className="grid gap-3 sm:grid-cols-2"><label className="flex cursor-pointer items-center gap-3 rounded-xl border border-white/10 bg-white/[0.04] p-4 text-sm"><input type="checkbox" checked={form.projector} onChange={(event) => setField("projector", event.target.checked)} /> Vidéoprojecteur +50 €</label><label className="rounded-xl border border-white/10 bg-white/[0.04] p-4 text-sm"><span className="flex items-center gap-3"><input type="checkbox" checked={form.printsQuantity > 0} onChange={(event) => setField("printsQuantity", event.target.checked ? 100 : 0)} /> Impressions différées</span><select value={form.printsQuantity} onChange={(event) => setField("printsQuantity", Number(event.target.value))} className="mt-3 w-full rounded-lg border border-white/10 bg-[#0f071e] p-2 text-xs text-white"><option value={0}>Aucune impression</option><option value={100}>100 photos — 20 €</option><option value={200}>200 photos — 40 €</option><option value={300}>300 photos — 60 €</option><option value={400}>400 photos — 80 €</option></select></label></div><p className="text-xs leading-5 text-white/55">Les impressions sont réalisées après l’événement et livrées à l’adresse de domicile indiquée. Quantité par tranches de 100 photos. Les tranches non utilisées sont remboursées après vérification.</p><button disabled={loadingRoute} className="inline-flex items-center gap-2 rounded-xl bg-[#D080A0] px-5 py-3 text-xs font-black uppercase disabled:opacity-50">{loadingRoute ? "Calcul du trajet…" : "Calculer les frais de trajet"} <ArrowRight size={16} /></button></form>{message && <p className="mt-5 rounded-xl border border-[#D080A0]/40 bg-[#D080A0]/10 p-4 text-sm text-[#f0c1d4]">{message}</p>}</Box><Box className="bg-[#170c2c]"><p className="text-xs font-black uppercase tracking-[0.3em] text-[#D080A0]">Récapitulatif</p><div className="mt-5 space-y-4 text-sm"><div className="flex justify-between gap-4"><span className="text-white/60">Location fixe — 24 h</span><strong>159 €</strong></div>{route && <div className="flex justify-between gap-4"><span className="flex items-center gap-2 text-white/60"><Clock3 size={15} /> Temps de route</span><strong>{formatDuration(route.minutes)}</strong></div>}{route && route.minutes <= 90 && <div className="flex justify-between gap-4"><span className="text-white/60">Frais de trajet, livraison et installation</span><strong>{deliveryFee} €</strong></div>}<div className="flex justify-between gap-4"><span className="text-white/60">Livraison</span><strong>{form.deliveryTime}</strong></div><div className="flex justify-between gap-4"><span className="text-white/60">Retrait le lendemain</span><strong>{form.pickupTime}</strong></div>{form.projector && <div className="flex justify-between gap-4"><span className="text-white/60">Vidéoprojecteur</span><strong>50 €</strong></div>}{form.printsQuantity > 0 && <div className="flex justify-between gap-4"><span className="text-white/60">Impressions livrées à domicile</span><strong>{printsFee} €</strong></div>}<div className="border-t border-white/10 pt-5"><div className="flex justify-between gap-4 text-xl"><span>Total estimé</span><strong className="text-[#f0a0c0]">{route && route.minutes <= 90 ? `${total} €` : "—"}</strong></div></div></div>{route && route.minutes <= 90 && <button onClick={reserveDate} disabled={sending} className="mt-7 w-full rounded-xl bg-[#D080A0] px-5 py-4 text-xs font-black uppercase disabled:opacity-50">{sending ? "Enregistrement…" : "Demander la réservation"}</button>}{route && route.minutes > 90 && <div className="mt-7 rounded-2xl border border-amber-300/30 bg-amber-300/10 p-5"><p className="font-black text-amber-100">Dérogation nécessaire</p><p className="mt-2 text-sm leading-6 text-amber-50/75">Le trajet dépasse 1 h 30. Une livraison plus éloignée peut être possible, mais uniquement après analyse et accord du livreur.</p><button onClick={exceptionalMail} className="mt-4 rounded-xl bg-amber-200 px-4 py-3 text-xs font-black uppercase text-[#321b05]">Demander l’analyse du livreur</button></div>}</Box></div>}
      {step === 3 && route && route.minutes <= 90 && <Box className="mx-auto mt-8 max-w-3xl border-[#D080A0]/40 bg-[#170c2c]"><p className="text-xs font-black uppercase tracking-[0.3em] text-[#D080A0]">Avant le paiement</p><h2 className="mt-3 text-xl font-black uppercase">Choisir le paiement de la caution</h2><p className="mt-2 text-sm leading-6 text-white/60">La caution de 300 € est remboursable selon les conditions indiquées. Choisis comment tu souhaites la verser.</p><div className="mt-5 grid gap-3 sm:grid-cols-2"><label className={`cursor-pointer rounded-2xl border p-4 ${form.depositPaymentMethod === "card" ? "border-[#D080A0] bg-[#D080A0]/10" : "border-white/10"}`}><input type="radio" name="depositPaymentMethod" value="card" checked={form.depositPaymentMethod === "card"} onChange={(event) => setField("depositPaymentMethod", event.target.value)} className="mr-3" /> <strong>Par carte maintenant</strong><span className="mt-2 block text-xs text-white/55">La caution est incluse dans le paiement Stripe et sera remboursée après la récupération.</span></label><label className={`cursor-pointer rounded-2xl border p-4 ${form.depositPaymentMethod === "cheque" ? "border-[#D080A0] bg-[#D080A0]/10" : "border-white/10"}`}><input type="radio" name="depositPaymentMethod" value="cheque" checked={form.depositPaymentMethod === "cheque"} onChange={(event) => setField("depositPaymentMethod", event.target.value)} className="mr-3" /> <strong>Par chèque à la livraison</strong><span className="mt-2 block text-xs text-white/55">Le chèque de 300 € sera remis lors de la livraison du photobooth.</span></label></div></Box>}
      {step === 5 && <Box className="mx-auto max-w-3xl"><p className="text-xs font-black uppercase tracking-[0.3em] text-[#D080A0]">Étape 5</p><h2 className="mt-3 text-3xl font-black uppercase">Contrat de location</h2><p className="mt-3 text-sm leading-6 text-white/60">Relis le contrat, signe avec ton doigt ou ta souris, puis valide ton identité par code e-mail. Le paiement sera ouvert ensuite.</p><div className="mt-6 rounded-2xl border border-white/10 bg-[#170c2c] p-5 text-sm leading-6"><p><strong>Location :</strong> {displayDate(selectedDate)} pendant 24 heures</p><p><strong>Adresse :</strong> {form.address}</p><p><strong>Horaires :</strong> livraison {form.deliveryTime}, retrait le lendemain {form.pickupTime}</p><p><strong>Total hors caution :</strong> {rentalTotal.toFixed(2)} € · <strong>Caution :</strong> 300 €</p><p className="mt-3 text-white/65">Annulation par e-mail à contact@partylens.fr. Si l’annulation intervient lorsque le livreur est arrivé, les frais de livraison et d’installation ne sont pas remboursés. La caution est remboursée sous 14 jours, ou sous 1 mois si une réparation doit être évaluée.</p></div><input value={contract.typedName} onChange={(event) => setContract((current) => ({ ...current, typedName: event.target.value }))} placeholder="Nom et prénom du signataire" className="mt-6 w-full rounded-xl border border-white/15 bg-white/[0.06] p-4 text-sm text-white outline-none focus:border-[#D080A0]" /><div className="mt-4 rounded-2xl border border-white/15 bg-white p-3"><canvas ref={signatureCanvas} width="900" height="220" onPointerDown={startSignature} onPointerMove={drawSignature} onPointerUp={endSignature} onPointerLeave={endSignature} className="h-40 w-full touch-none cursor-crosshair rounded-xl bg-white" /><button type="button" onClick={clearSignature} className="mt-2 text-xs font-black uppercase text-[#B85B83]">Effacer la signature</button></div><label className="mt-5 flex items-start gap-3 text-sm text-white/80"><input type="checkbox" checked={contract.accepted} onChange={(event) => setContract((current) => ({ ...current, accepted: event.target.checked }))} className="mt-1" /> J’accepte le contrat de location, les CGU, les CGV et les mentions légales de PartyLens.</label><div className="mt-5 grid gap-3 sm:grid-cols-[1fr_auto]"><input value={contract.code} onChange={(event) => setContract((current) => ({ ...current, code: event.target.value }))} placeholder="Code reçu par e-mail" inputMode="numeric" className="rounded-xl border border-white/15 bg-white/[0.06] p-4 text-sm text-white outline-none focus:border-[#D080A0]" /><button type="button" onClick={contract.codeSent ? verifyContractCode : sendContractCode} disabled={contract.loading} className="rounded-xl bg-[#D080A0] px-5 py-3 text-xs font-black uppercase disabled:opacity-50">{contract.loading ? "…" : contract.codeSent ? "Valider le code" : "Recevoir le code"}</button></div>{contract.url && <a href={contract.url} target="_blank" rel="noreferrer" className="mt-4 inline-flex text-sm font-bold text-[#f0a0c0]">Ouvrir le contrat PDF</a>}<button type="button" onClick={payAfterContract} disabled={sending || !contract.token || !contract.accepted || !contract.typedName.trim()} className="mt-7 w-full rounded-xl bg-[#D080A0] px-5 py-4 text-xs font-black uppercase disabled:opacity-50">{sending ? "Préparation…" : "Valider le contrat et aller au paiement"}</button>{message && <p className="mt-5 rounded-xl border border-[#D080A0]/40 bg-[#D080A0]/10 p-4 text-sm text-[#f0c1d4]">{message}</p>}</Box>}
      {step === 6 && <div className="mx-auto max-w-2xl rounded-3xl border border-emerald-300/30 bg-emerald-300/10 p-8 text-center"><CalendarDays className="mx-auto text-emerald-200" size={42} /><h2 className="mt-5 text-3xl font-black uppercase">Paiement confirmé</h2><p className="mt-4 text-sm leading-6 text-white/70">Ta location du {selectedDate ? displayDate(selectedDate) : "photobooth"} est enregistrée. Livraison prévue à {form.deliveryTime}, retrait le lendemain à {form.pickupTime}. {form.depositPaymentMethod === "cheque" ? "La caution de 300 € sera remise par chèque à la livraison." : "La caution de 300 € sera remboursée selon les conditions prévues."} Tu recevras la confirmation par e-mail.</p><Link href="/" className="mt-7 inline-flex items-center gap-2 rounded-xl bg-[#D080A0] px-5 py-3 text-xs font-black uppercase">Retour au site <ArrowRight size={16} /></Link></div>}
      {step === 5 && contract.token && <button type="button" onClick={buildContractPdf} className="mx-auto mt-5 block rounded-xl border border-[#D080A0] px-5 py-3 text-xs font-black uppercase text-[#f0a0c0]">Ouvrir le contrat PDF avant le paiement</button>}
    </div></section>
    <section className="border-t border-white/10 bg-[#170c2c] px-6 py-12 sm:px-10 lg:px-16"><div className="mx-auto grid max-w-6xl gap-5 md:grid-cols-3"><div className="rounded-2xl border border-white/10 p-5"><Projector className="text-[#f0a0c0]" size={22} /><p className="mt-4 font-black uppercase">Option vidéoprojecteur</p><p className="mt-2 text-sm text-white/55">+50 € si PartyLens fournit le matériel.</p></div><div className="rounded-2xl border border-white/10 p-5"><Usb className="text-[#f0a0c0]" size={22} /><p className="mt-4 font-black uppercase">Clé USB offerte</p><p className="mt-2 text-sm text-white/55">Impressions différées livrées à domicile en tranches de 100.</p></div><div className="rounded-2xl border border-white/10 p-5"><ShieldCheck className="text-[#f0a0c0]" size={22} /><p className="mt-4 font-black uppercase">Dérogation possible</p><p className="mt-2 text-sm text-white/55">Au-delà de 1 h 30, analyse obligatoire par le livreur.</p></div></div></section>
  </main>;
}
