"use client";

import { canManageEvent } from "@/lib/access.mjs";
import CheckoutReceipt from "@/components/CheckoutReceipt";
import { showConfirm } from "@/lib/dialogs";
import { useThemeMode } from "@/hooks/useThemeMode";
import { useState, useEffect, Suspense } from 'react';
import { useRouter } from 'next/navigation';
import { db, auth } from '@/lib/firebase';
import {
  collection,
  addDoc,
  serverTimestamp,
  query,
  where,
  onSnapshot,
  orderBy,
  doc,
  updateDoc,
  runTransaction
} from 'firebase/firestore';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import Link from 'next/link';
import { QRCodeSVG } from 'qrcode.react';
import {
  ArrowLeft,
  ArrowRight,
  UserCircle,
  CheckCircle2,
  Loader2,
  Package,
  EyeOff,
  LogOut,
  Edit2,
  Download,
  CreditCard,
  AlertTriangle,
  Star,
  ImageIcon,
  BookOpen,
  Sun,
  Moon,
  Palette,
  Presentation,
  Camera
} from 'lucide-react';
import { Logo } from '@/components/logo';

const toLocalDateInput = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

function AdminContent() {
  const router = useRouter();
  const FREE_OWNER_EMAIL = 'damiendenne.nicolastual@outlook.fr';

  const [darkMode, setDarkMode] = useThemeMode();
  const [user, setUser] = useState(null);
  const [userData, setUserData] = useState(null);
  const [myEvents, setMyEvents] = useState([]);
  const [eventsError, setEventsError] = useState(false);
  const [receiptSession, setReceiptSession] = useState(null);
  const [step, setStep] = useState(0);
  const [formData, setFormData] = useState({ eventName: "", eventDate: "", includeUsb: false });
  const [loading, setLoading] = useState(true);
  const [activeEventId, setActiveEventId] = useState("");
  const [activeEventData, setActiveEventData] = useState(null);
  const [notify, setNotify] = useState({ show: false, msg: "" });

  const [shippingData, setShippingData] = useState({
    name: "",
    address: "",
    zip: "",
    city: "",
    phone: ""
  });

  const [isEditingCode, setIsEditingCode] = useState(false);
  const [newDjCode, setNewDjCode] = useState("");
  const [savingDjCode, setSavingDjCode] = useState(false);

  useEffect(() => {
    let unsubUser = () => {};
    let unsubEvents = () => {};

    const unsubAuth = onAuthStateChanged(auth, (currentUser) => {
      if (window.ReactNativeWebView) {
        if (currentUser && !currentUser.isAnonymous) {
          currentUser.getIdToken().then(token => window.ReactNativeWebView?.postMessage(JSON.stringify({ type:'partylens-auth-token', token }))).catch(() => {});
        } else {
          window.ReactNativeWebView.postMessage(JSON.stringify({ type:'partylens-auth-token', token:null }));
        }
      }
      unsubUser();
      unsubEvents();
      setMyEvents([]);
      setUserData(null);
      if (!currentUser || currentUser.isAnonymous) {
        setUser(null);
        const redirect = location.pathname + location.search;
        router.replace('/login?redirect=' + encodeURIComponent(redirect));
        return;
      }

      setLoading(true);
      setUser(currentUser);

      unsubUser = onSnapshot(doc(db, "users", currentUser.uid), (snap) => {
        if (!snap.exists()) {
          if (!snap.metadata?.fromCache && !snap.metadata?.hasPendingWrites) router.replace("/register?completeProfile=1");
          return;
        }

        const uData = snap.data();
        setUserData(uData);
        unsubEvents();

        let qEvents;
        if (uData.linkedDjCode) {
          const cleanCode = uData.linkedDjCode.trim().toUpperCase();
          qEvents = query(collection(db, "events"), where("djCode", "==", cleanCode));
        } else {
          qEvents = query(
            collection(db, "events"),
            where("userId", "==", currentUser.uid),
            orderBy("createdAt", "desc")
          );
        }

        unsubEvents = onSnapshot(qEvents, (eSnap) => {
          const evts = eSnap.docs.map((eventDoc) => ({
            ...eventDoc.data(),
            id: eventDoc.id
          }));

          if (uData.linkedDjCode) {
            evts.sort((a, b) => {
              return (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0);
            });
          }

          setEventsError(false);
          setMyEvents(evts);
          if (window.ReactNativeWebView) {
            window.ReactNativeWebView.postMessage(JSON.stringify({
              type: 'partylens-events',
              events: evts.map(event => ({
                id: event.id,
                name: event.eventName || 'Soirée PartyLens',
                date: event.eventDate?.toDate?.()?.toISOString?.() || event.eventDate?.toISOString?.() || (typeof event.eventDate === 'string' ? event.eventDate : null),
              })),
            }));
          }
          setLoading(false);
        }, (error) => {
          console.error("Erreur Firestore events:", error);
          setEventsError(true);
          setLoading(false);
        });
      }, (error) => {
        console.error("Erreur Firestore users:", error);
        setLoading(false);
      });
    });

    return () => {
      unsubAuth();
      unsubUser();
      unsubEvents();
    };
  }, [router]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const params = new URLSearchParams(window.location.search);
    const success = params.get("success");

    if (success === "true") {
      setReceiptSession(params.get('session_id') || '');
    }
  }, []);

  const handleUpdateDjCode = async () => {
    const code = newDjCode.trim().toUpperCase();
    if (!code || !user || savingDjCode) return;

    setSavingDjCode(true);
    try {
      const response = await fetch("/api/admin/link-dj-code", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${await user.getIdToken()}`
        },
        body: JSON.stringify({ code })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Impossible d’ajouter ce code DJ.");

      setIsEditingCode(false);
      setNotify({ show: true, msg: result.message || "CODE DJ AJOUTÉ : ACCÈS À LA RÉGIE ACTIVÉ." });
      setTimeout(() => setNotify({ show: false, msg: "" }), 3000);
    } catch (e) {
      console.error(e);
      setNotify({ show: true, msg: e.message || "ERREUR LORS DE L’AJOUT DU CODE DJ." });
      setTimeout(() => setNotify({ show: false, msg: "" }), 5000);
    } finally {
      setSavingDjCode(false);
    }
  };

  const isPlanValid = () => {
    if (user?.email?.trim().toLowerCase() === FREE_OWNER_EMAIL) return true;
    if (!userData?.plan) return false;
    if (userData.plan === "DEMO") {
      if (myEvents && myEvents.length > 0) {
        return false;
      }
      return true;
    }

    if (userData.plan === "VIP GOLD" || userData.manualPlanOverride === true) return true;

    if (!userData?.lastPaymentDate) return false;

    const lastPay = typeof userData.lastPaymentDate.toDate === 'function'
      ? userData.lastPaymentDate.toDate()
      : new Date(userData.lastPaymentDate);

    const now = new Date();
    const diffInDays = (now - lastPay) / (1000 * 60 * 60 * 24);
    const limitDays = 30;

    return diffInDays <= limitDays;
  };

  const buildEventPayload = () => {
    const djCode = "DJ-" + Math.floor(100 + Math.random() * 900);
    const trialDate = formData.eventDate ? new Date(`${formData.eventDate}T00:00:00`) : null;

    return {
      userId: user.uid,
      eventName: formData.eventName,
      djCode,
      plan: userData?.plan || 'BRONZE',
      createdAt: serverTimestamp(),
      ...(userData?.plan === 'DEMO' ? { demoExpiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) } : {}),
      ...(userData?.plan === 'DEMO' && trialDate ? { eventDate: trialDate } : {}),
      ...(userData?.plan === 'DEMO' ? { demoPhotoCount: 0 } : {}),
      status: "active",
      frameUrl: "",
      usbOrdered: false,
      guestOptions: {
        photobooth: true,
        gallery: userData?.plan !== 'DEMO',
        guestbook: userData?.plan !== 'DEMO',
        mediaUpload: userData?.plan !== 'DEMO',
        musicRequests: userData?.plan !== 'DEMO',
        karaokeRequests: false
      }
    };
  };

  const createEventRecord = async (eventPayload) => {
    if (eventPayload.plan !== 'DEMO') return addDoc(collection(db, 'events'), eventPayload);
    const userRef = doc(db, 'users', user.uid);
    const eventRef = doc(collection(db, 'events'));
    await runTransaction(db, async (transaction) => {
      const userSnapshot = await transaction.get(userRef);
      if (!userSnapshot.exists() || userSnapshot.data().plan !== 'DEMO' || userSnapshot.data().demoEventId) {
        throw new Error("L’essai gratuit a déjà été utilisé pour une soirée.");
      }
      transaction.set(eventRef, eventPayload);
      transaction.update(userRef, { demoEventId: eventRef.id });
    });
    return eventRef;
  };

  const handleStartCreate = () => {
    if (!isPlanValid()) {
      router.push('/admin/plan-selection');
      return;
    }

    setActiveEventId("");
    setFormData({ eventName: "", eventDate: "", includeUsb: false });
    setShippingData({ name: "", address: "", zip: "", city: "", phone: "" });

    if (userData?.role === 'organisateur' && userData?.isStandalone === false) {
      setNotify({ show: true, msg: "SEUL VOTRE DJ PEUT CRÉER UNE SOIRÉE." });
      return;
    }

    setStep(1);
  };

  const handleCheckBeforeCreate = () => {
    if (!formData.eventName) return;
    if (userData?.plan === 'DEMO') {
      const selectedDate = formData.eventDate ? new Date(`${formData.eventDate}T00:00:00`) : null;
      const now = new Date();
      const latestDate = new Date(now);
      latestDate.setDate(latestDate.getDate() + 7);
      latestDate.setHours(23, 59, 59, 999);
      if (!selectedDate || selectedDate < new Date(now.getFullYear(), now.getMonth(), now.getDate()) || selectedDate > latestDate) {
        alert("Pour l’essai gratuit, choisis une date comprise entre aujourd’hui et les 7 prochains jours.");
        return;
      }
    }

    if (formData.includeUsb) {
      setStep(5);
    } else {
      executeCreateEvent();
    }
  };

  const handlePayExtraUsb = async () => {
    if (!formData.eventName || !user || loading) return;

    setLoading(true);

    try {
      const eventPayload = buildEventPayload();

      // Reuse the pending event if the network failed before checkout opened.
      const docRef = activeEventId ? doc(db, "events", activeEventId) : await createEventRecord({
        ...eventPayload,
        paymentStatus: "pending",
        usbPaid: false
      });
      setActiveEventId(docRef.id);
      if (activeEventId) await updateDoc(docRef, { eventName: formData.eventName });

      const response = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await user.getIdToken()}` },
        body: JSON.stringify({
          planId: 'usb_only',
          usbQty: 1,
          userId: user.uid,
          eventId: docRef.id,
          eventName: formData.eventName,
          shippingInfo: shippingData
        }),
      });

      const data = await response.json();

      if (data.url) {
        window.location.href = data.url;
      } else {
        throw new Error(data.error || "Erreur checkout");
      }
    } catch (e) {
      console.error(e);
      alert("Erreur de connexion au paiement.");
      setLoading(false);
    }
  };

  const executeCreateEvent = async () => {
    setLoading(true);

    try {
      const eventPayload = buildEventPayload();
      const docRef = activeEventId ? doc(db, "events", activeEventId) : await createEventRecord(eventPayload);
      if (activeEventId) await updateDoc(docRef, { eventName: formData.eventName, paymentStatus: 'not_required' });

      setActiveEventId(docRef.id);
      setActiveEventData({ id: docRef.id, ...eventPayload });
      setStep(3);
    } catch (e) {
      console.error(e);
      alert("Erreur création");
    } finally {
      setLoading(false);
    }
  };

  const handleHideEvent = async (eventId) => {
    if (!(await showConfirm("Voulez-vous masquer cette soirée ?"))) return;

    try {
      await updateDoc(doc(db, "events", eventId), {
        hiddenByDJ: true
      });

      setNotify({ show: true, msg: "SOIRÉE MASQUÉE" });
      setTimeout(() => setNotify({ show: false, msg: "" }), 3000);
    } catch (e) {
      console.error(e);
      alert("Erreur lors du masquage.");
    }
  };

  const handleToggleGuestOption = async (eventId, option, enabled) => {
    if (myEvents.find((event) => event.id === eventId)?.plan === 'DEMO') {
      setNotify({ show: true, msg: "LES OPTIONS INVITÉS SONT LIMITÉES PENDANT L’ESSAI." });
      setTimeout(() => setNotify({ show: false, msg: "" }), 3000);
      return;
    }
    try {
      await updateDoc(doc(db, "events", eventId), {
        [`guestOptions.${option}`]: enabled
      });
      setMyEvents((events) => events.map((event) => event.id === eventId
        ? { ...event, guestOptions: { ...(event.guestOptions || {}), [option]: enabled } }
        : event
      ));
    } catch (e) {
      console.error(e);
      alert("Impossible de modifier cette option.");
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
    router.push('/login');
  };

  if (!user || (loading && step === 0)) {
    return (
      <div className={`min-h-screen flex items-center justify-center font-black italic uppercase tracking-[0.3em] ${
        darkMode ? 'bg-[#0f071e] text-white' : 'bg-[#f4f4f6] text-slate-900'
      }`}>
        <Loader2 className="animate-spin text-[#D080A0] mr-3" size={24} />
        Chargement...
      </div>
    );
  }

  if (!userData) return <main className="p-8" role="alert">Compte indisponible. <button className="underline" onClick={() => location.reload()}>Réessayer</button></main>;

  const visibleEvents = myEvents.filter((event) => {
    return !(userData?.role === 'dj' && event.hiddenByDJ);
  });

  const validSubscription = isPlanValid();

  const cardBg = `admin-dashboard-card ${darkMode
    ? 'bg-[#170c2c] border border-white/10 text-white shadow-[0_10px_30px_rgba(0,0,0,0.5)]'
    : 'bg-[#eaeaea] border border-slate-300 text-slate-900 shadow-lg'}`;

  const inputBg = darkMode
    ? 'bg-[#150a28] border-white/10 text-white placeholder-gray-500 focus:border-[#D080A0]'
    : 'bg-white border-slate-300 text-slate-900 placeholder-slate-400 focus:border-[#D080A0]';

  return (
    <main className={`admin-dashboard min-h-screen relative overflow-hidden p-6 md:p-12 font-sans transition-colors duration-300 flex flex-col ${
      darkMode
        ? 'bg-[#0f071e] text-white selection:bg-[#D080A0] selection:text-white'
        : 'bg-[#f4f4f6] text-slate-900 selection:bg-[#D080A0] selection:text-white'
    }`}>
      {/* Bouton Switch Mode Clair / Sombre */}
      <button
        onClick={() => setDarkMode(!darkMode)}
        className={`absolute top-6 right-6 z-50 flex items-center gap-2 px-4 py-2 rounded-full text-xs font-bold transition-all shadow-md border ${
          darkMode
            ? 'bg-white/15 text-[#D080A0] border-white/20 hover:bg-white/25'
            : 'bg-[#eaeaea] text-slate-700 border-slate-300 hover:bg-[#dedede]'
        }`}
        aria-label="Changer le mode d'affichage"
      >
        {darkMode ? <Sun size={15} /> : <Moon size={15} />}
        <span>{darkMode ? "Mode Clair" : "Mode Sombre"}</span>
      </button>

      <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
        {darkMode && (
          <>
            <div className="absolute top-[10%] left-1/2 -translate-x-1/2 w-[700px] h-[400px] bg-gradient-to-r from-[#D080A0] via-[#D080A0] to-[#F0A0C0] rounded-full blur-[140px]"></div>
            <div className="absolute bottom-10 right-10 w-[500px] h-[300px] bg-gradient-to-tr from-[#D080A0] to-[#D080A0] rounded-full blur-[120px]"></div>
          </>
        )}
      </div>

      <div className="max-w-6xl mx-auto relative z-10 w-full flex-grow">
        {receiptSession !== null && <CheckoutReceipt kind="order" user={user} sessionId={receiptSession} />}
        {eventsError && <p role="alert" className="my-8 rounded-xl border border-[#D080A0] p-4 text-center">
          Impossible de charger tes soirées. <button className="underline" onClick={() => location.reload()}>Réessayer</button>
        </p>}

        {step === 0 && (
          <div>
            <header className="flex flex-col md:flex-row justify-between items-center mb-20 gap-6">
              <Logo classNameLogo="w-48" classNameText="mt-24"/>

              <div className="flex flex-wrap items-center justify-end gap-4">
                <button
                  onClick={handleLogout}
                  className={`${cardBg} px-6 py-3 rounded-2xl flex items-center gap-2 text-[10px] font-black uppercase cursor-pointer transition-all hover:opacity-80`}
                >
                  <LogOut size={16} /> DÉCO
                </button>

                <Link
                  href="/avis"
                  className="admin-dashboard-action bg-[#D080A0] hover:bg-[#D080A0] text-white px-6 py-3 rounded-2xl flex items-center gap-2 text-[10px] font-black uppercase border border-[#D080A0] no-underline transition-all shadow-[0_0_15px_rgba(208,128,160,0.2)]"
                >
                  <Star size={16} /> AVIS
                </Link>

                <Link
                  href="/admin/profil"
                  className={`${cardBg} px-8 py-3 rounded-2xl flex items-center gap-2 text-[10px] font-black uppercase no-underline transition-all hover:opacity-80`}
                >
                  <UserCircle size={18} /> MON COMPTE
                </Link>

                {!(userData?.role === 'organisateur' && userData?.isStandalone === false) && (
                  <button
                    onClick={handleStartCreate}
                    className={`${validSubscription ? 'bg-gradient-to-r from-[#D080A0] via-[#D080A0] to-[#D080A0] shadow-[0_0_20px_rgba(208,128,160,0.4)]' : 'bg-[#D080A0]'} text-white px-10 py-3 rounded-2xl font-black uppercase text-[10px] tracking-widest border border-[#D080A0] cursor-pointer hover:scale-105 transition-all`}
                  >
                    {validSubscription ? '+ CRÉER SOIRÉE' : '⚠️ S\'ABONNER'}
                  </button>
                )}
              </div>
            </header>

            {userData && (
              <div className={`mb-10 p-6 rounded-[30px] flex flex-col md:flex-row items-center justify-between gap-6 ${cardBg}`}>
                <div className="flex items-center gap-4">
                  <div className="p-3 bg-[#D080A0] rounded-xl border border-[#D080A0] text-white">
                    <Edit2 size={20} />
                  </div>

                  <div>
                    <p className={`text-[10px] font-black uppercase ${darkMode ? 'text-gray-400' : 'text-slate-500'}`}>{userData.linkedDjCode ? 'Votre code DJ lié' : 'Accéder à une régie DJ'}</p>
                    <p className="mt-1 text-sm font-medium">{userData.linkedDjCode ? `Code actuel : ${userData.linkedDjCode}` : 'Saisis le code DJ communiqué par l’organisateur.'}</p>
                  </div>
                </div>

                {isEditingCode ? (
                  <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center">
                    <input
                      type="text"
                      aria-label="Code DJ communiqué par l’organisateur"
                      placeholder="DJ-123"
                      className={`px-6 py-3 rounded-xl border border-[#D080A0] font-black uppercase text-center outline-none ${inputBg}`}
                      value={newDjCode}
                      onChange={(e) => setNewDjCode(e.target.value.toUpperCase())}
                    />

                    <button
                      onClick={handleUpdateDjCode}
                      disabled={savingDjCode || !newDjCode.trim()}
                      className="bg-gradient-to-r from-[#D080A0] to-[#D080A0] text-white px-6 py-3 rounded-xl font-black uppercase text-[10px] border-none cursor-pointer shadow-md disabled:cursor-wait disabled:opacity-60"
                    >
                      {savingDjCode ? 'VÉRIFICATION…' : 'VALIDER'}
                    </button>

                    <button
                      onClick={() => setIsEditingCode(false)}
                      className={`font-bold uppercase text-[10px] cursor-pointer bg-transparent border-none ${darkMode ? 'text-gray-400 hover:text-white' : 'text-slate-600 hover:text-slate-900'}`}
                    >
                      Annuler
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => {
                      setNewDjCode(userData.linkedDjCode || '');
                      setIsEditingCode(true);
                    }}
                    className={`px-8 py-3 rounded-xl font-black uppercase text-[10px] cursor-pointer transition-all ${
                      darkMode
                        ? 'bg-white/5 hover:bg-white/10 text-white border border-white/10'
                        : 'bg-slate-200 hover:bg-slate-300 text-slate-700 border border-slate-300'
                    }`}
                  >
                    {userData.linkedDjCode ? 'MODIFIER MON CODE DJ' : 'AJOUTER UN CODE DJ'}
                  </button>
                )}
              </div>
            )}

            <div className="flex flex-col md:flex-row justify-between items-end mb-10 gap-6">
              <h2 className={`text-[11px] font-black uppercase tracking-[0.4em] italic ${darkMode ? 'text-[#D080A0]' : 'text-[#D080A0]'}`}>
                Mes événements
              </h2>
            </div>

            {/* Cartes en ligne horizontale */}
            <div className="flex flex-col gap-6">
              {visibleEvents.map((event) => {
                const canManage = canManageEvent(event, user.uid);
                const isDemoEvent = event.plan === 'DEMO';
                const gallery = `/admin/${event.id}/galerie`;
                return (
                <div
                  key={event.id}
                  className={`p-6 md:p-8 rounded-[35px] flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 transition-all hover:border-[#D080A0] ${cardBg}`}
                >
                  {/* Partie gauche : Nom de la soirée et badge USB */}
                  <div className="flex flex-col gap-2 max-w-full min-w-0 lg:w-1/4 lg:shrink-0">
                    {event.usbOrdered && event.paymentStatus !== "pending" && (
                      <div className="flex items-center gap-2 bg-[#D080A0] text-white px-3 py-1 rounded-full border border-[#D080A0] w-fit">
                        <Package size={12} />
                        <span className="text-[8px] font-black uppercase tracking-tighter">Clé USB incluse</span>
                      </div>
                    )}
                    <h3 className="text-2xl font-black italic uppercase tracking-tighter break-words">
                      {event.eventName}
                    </h3>
                  </div>

                  {/* Partie droite : Tous les boutons alignés en ligne */}
                  <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto">
                    {canManage ? (
                      <Link
                        href={`/admin/${event.id}/dashboard`}
                        className="px-4 py-3 bg-gradient-to-r from-[#D080A0] to-[#D080A0] text-white rounded-xl font-black uppercase text-[9px] no-underline flex items-center gap-1.5 shadow-[0_0_15px_rgba(208,128,160,0.3)] hover:from-[#D080A0] hover:to-[#D080A0] transition-all"
                      >
                        RÉGIE
                      </Link>
                    ) : (
                      <div className={`px-4 py-3 rounded-xl text-center text-[9px] font-bold uppercase border border-dashed ${darkMode ? 'bg-white/5 text-gray-400 border-white/10' : 'bg-slate-200 text-slate-600 border-slate-300'}`}>
                        {event.status === 'terminé' ? "Terminée" : "En cours"}
                      </div>
                    )}

                    <Link
                      href={`/event/${event.id}`}
                      className={`px-4 py-3 rounded-xl font-black uppercase text-[9px] tracking-wider transition-all no-underline flex items-center gap-1.5 ${
                        darkMode
                          ? 'bg-white/5 hover:bg-white/10 text-gray-300 hover:text-white border border-white/10'
                          : 'bg-slate-200 hover:bg-slate-300 text-slate-700 border border-slate-300'
                      }`}
                    >
                      INVITÉS <ArrowRight size={12} />
                    </Link>

                    <Link
                      href={gallery}
                      className="admin-dashboard-action px-4 py-3 bg-[#D080A0] hover:bg-[#D080A0] text-white rounded-xl font-black uppercase text-[9px] no-underline flex items-center gap-1.5 border border-[#D080A0] transition-all"
                    >
                      <ImageIcon size={12} /> GALERIE
                    </Link>

                    {!isDemoEvent && event.guestOptions?.guestbook !== false && <Link
                      href={`/event/${event.id}/guestbook`}
                      className="admin-dashboard-action px-4 py-3 bg-[#D080A0] hover:bg-[#D080A0] text-white rounded-xl font-black uppercase text-[9px] no-underline flex items-center gap-1.5 border border-[#D080A0] transition-all"
                    >
                      <BookOpen size={12} /> LIVRE D'OR
                    </Link>}

                    {/* Bouton FOND DIAPO relié au catalogue de cadres avec transmission de l'eventId */}
                    {canManage && <Link
                      href={`/admin/catalogue-cadres?eventId=${event.id}`}
                      className="admin-dashboard-action px-4 py-3 bg-[#D080A0] hover:bg-[#D080A0] text-white rounded-xl font-black uppercase text-[9px] no-underline flex items-center gap-1.5 border border-[#D080A0] transition-all"
                    >
                      <Palette size={12} /> FOND DIAPO
                    </Link>}

                    {/* Bouton DIAPORAMA relié à la vue live / diaporama de l'événement */}
                    {!isDemoEvent && event.guestOptions?.slideshow !== false && <Link
                      href={`/admin/${event.id}/live`}
                      className="admin-dashboard-action px-4 py-3 bg-[#D080A0] hover:bg-[#D080A0] text-white rounded-xl font-black uppercase text-[9px] no-underline flex items-center gap-1.5 border border-[#D080A0] transition-all"
                    >
                      <Presentation size={12} /> DIAPORAMA
                    </Link>}

                    {/* Bouton PHOTOBOOTH mis à jour */}
                    <Link
                      href={`/photobooth/${event.id}`}
                      className="admin-dashboard-action px-4 py-3 bg-[#D080A0] hover:bg-[#D080A0] text-white rounded-xl font-black uppercase text-[9px] no-underline flex items-center gap-1.5 border border-[#D080A0] transition-all"
                    >
                      <Camera size={12} /> PHOTOBOOTH
                    </Link>

                    {!isDemoEvent && event.status === 'terminé' && userData?.role !== 'dj' && (
                      <Link
                        href={gallery}
                        className="px-4 py-3 bg-[#D080A0] hover:bg-[#D080A0] text-white rounded-xl font-black uppercase text-[9px] no-underline flex items-center gap-1.5 shadow-lg shadow-emerald-500/20 transition-all"
                      >
                        <Download size={12} /> TÉLÉCHARGER
                      </Link>
                    )}

                    {canManage && !isDemoEvent && userData?.role === 'dj' && (
                      <button
                        onClick={() => handleHideEvent(event.id)}
                        className="admin-dashboard-action px-4 py-3 bg-[#D080A0] hover:bg-[#D080A0] text-white rounded-xl font-black uppercase text-[9px] border border-[#D080A0] cursor-pointer flex items-center gap-1.5 transition-all"
                      >
                        <EyeOff size={12} /> MASQUER
                      </button>
                    )}
                  </div>

                  {canManage && !isDemoEvent && <div className={`admin-dashboard-options w-full lg:max-w-[42%] rounded-2xl border p-4 ${darkMode ? 'border-white/10 bg-white/[0.03]' : 'border-slate-300 bg-white/60'}`}>
                    <p className="mb-3 text-[9px] font-black uppercase tracking-widest text-[#D080A0]">Options page invités</p>
                    <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
                      {[
                        ['photobooth', 'Photobooth'],
                        ['gallery', 'Galerie'],
                        ['guestbook', "Livre d’or"],
                        ['mediaUpload', 'Ajout médias'],
                        ['musicRequests', 'Demandes DJ'],
                        ['karaokeRequests', 'Demandes karaoké']
                      ].map(([key, label]) => {
                        const checked = event.guestOptions?.[key] !== false;
                        return (
                          <label key={key} className="admin-dashboard-option-label flex cursor-pointer items-center gap-2 text-[9px] font-bold uppercase">
                            <input
                              type="checkbox"
                              checked={checked}
                              disabled={isDemoEvent}
                              onChange={(e) => handleToggleGuestOption(event.id, key, e.target.checked)}
                              className="h-4 w-4 accent-[#D080A0]"
                            />
                            <span>{label}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>}
                </div>
                );
              })}
            </div>
          </div>
        )}
        {step === 1 && (
          <div className={`p-12 rounded-[50px] max-w-xl mx-auto text-center animate-in zoom-in shadow-2xl ${cardBg}`}>
            <button onClick={() => setStep(0)} className={`mb-10 bg-transparent border-none cursor-pointer font-black flex items-center gap-2 ${darkMode ? 'text-gray-400 hover:text-white' : 'text-slate-600 hover:text-slate-900'}`}>
              <ArrowLeft size={14} /> RETOUR
            </button>
            <h2 className="text-4xl font-black italic uppercase mb-12 tracking-tighter">
              Nouvelle <span className="text-[#D080A0]">Soirée</span>
            </h2>
            <input
              type="text"
              placeholder="NOM DE L'ÉVÉNEMENT"
              className={`w-full p-8 rounded-[30px] font-black uppercase outline-none transition-all text-xl border ${inputBg}`}
              value={formData.eventName}
              onChange={(e) => setFormData({ ...formData, eventName: e.target.value })}
            />
            {userData?.plan === 'DEMO' && <div className="mt-6 text-left">
              <label htmlFor="trial-event-date" className={`mb-2 block text-xs font-black uppercase tracking-wider ${darkMode ? 'text-white/80' : 'text-slate-700'}`}>Date de la soirée (dans les 7 prochains jours)</label>
              <input
                id="trial-event-date"
                type="date"
                required
                min={toLocalDateInput(new Date())}
                max={(() => { const date = new Date(); date.setDate(date.getDate() + 7); return toLocalDateInput(date); })()}
                value={formData.eventDate}
                onChange={(e) => setFormData({ ...formData, eventDate: e.target.value })}
                className={`w-full rounded-2xl border p-5 font-bold outline-none ${inputBg}`}
              />
            </div>}
            <div
              onClick={() => setFormData({ ...formData, includeUsb: !formData.includeUsb })}
              className={`mt-6 w-full p-6 rounded-[30px] border transition-all cursor-pointer flex items-center justify-between ${
                formData.includeUsb
                  ? 'bg-[#D080A0] border-[#D080A0] shadow-[0_0_20px_rgba(208,128,160,0.2)]'
                  : darkMode ? 'bg-white/5 border-white/10 hover:border-white/20' : 'bg-white/60 border-slate-300 hover:border-slate-400'
              }`}
            >
              <div className="flex items-center gap-4 text-left">
                <Package size={24} className={formData.includeUsb ? "text-[#D080A0]" : darkMode ? "text-gray-400" : "text-slate-500"} />
                <div>
                  <p className={`font-black uppercase tracking-widest text-[12px] ${formData.includeUsb ? '' : darkMode ? 'text-gray-300' : 'text-slate-700'}`}>INCLURE UNE CLÉ USB</p>
                  <p className="text-[10px] font-bold uppercase mt-1 text-[#D080A0]">
                    Option physique (+15,00 €)
                  </p>
                </div>
              </div>
              <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center ${formData.includeUsb ? 'border-[#D080A0] bg-[#D080A0]' : 'border-gray-500'}`}>
                {formData.includeUsb && <CheckCircle2 size={14} className="text-white" />}
              </div>
            </div>
            <button onClick={handleCheckBeforeCreate} className="w-full p-8 rounded-[30px] bg-gradient-to-r from-[#D080A0] via-[#D080A0] to-[#D080A0] font-black uppercase text-white cursor-pointer mt-8 border-none shadow-[0_0_25px_rgba(208,128,160,0.5)] transition-all hover:scale-[1.02]">
              LANCER LA SOIRÉE
            </button>
          </div>
        )}

        {step === 5 && (
          <div className={`p-12 rounded-[50px] max-w-xl mx-auto text-center animate-in zoom-in shadow-2xl ${cardBg}`}>
            <Package size={40} className="text-[#D080A0] mx-auto mb-6" />
            <h2 className="text-3xl font-black italic uppercase mb-2">Livraison de la clé</h2>
            <p className={`text-xs font-bold uppercase mb-6 ${darkMode ? 'text-gray-400' : 'text-slate-600'}`}>
              Option facturée 15,00 €
            </p>
            <div className="grid gap-4 text-left">
              <input type="text" placeholder="NOM ET PRÉNOM" className={`w-full p-5 rounded-2xl font-bold text-xs uppercase outline-none border ${inputBg}`} value={shippingData.name} onChange={(e) => setShippingData({ ...shippingData, name: e.target.value.toUpperCase() })} />
              <input type="text" placeholder="ADRESSE" className={`w-full p-5 rounded-2xl font-bold text-xs uppercase outline-none border ${inputBg}`} value={shippingData.address} onChange={(e) => setShippingData({ ...shippingData, address: e.target.value.toUpperCase() })} />
              <div className="grid grid-cols-2 gap-4">
                <input type="text" placeholder="CODE POSTAL" className={`w-full p-5 rounded-2xl font-bold text-xs outline-none border ${inputBg}`} value={shippingData.zip} onChange={(e) => setShippingData({ ...shippingData, zip: e.target.value })} />
                <input type="text" placeholder="VILLE" className={`w-full p-5 rounded-2xl font-bold text-xs uppercase outline-none border ${inputBg}`} value={shippingData.city} onChange={(e) => setShippingData({ ...shippingData, city: e.target.value.toUpperCase() })} />
              </div>
              <input type="tel" placeholder="TÉLÉPHONE" className={`w-full p-5 rounded-2xl font-bold text-xs outline-none border ${inputBg}`} value={shippingData.phone} onChange={(e) => setShippingData({ ...shippingData, phone: e.target.value })} />
            </div>
            <button onClick={() => setStep(1)} className="mt-4 p-3 font-bold">Retour</button>
            <button onClick={() => setStep(4)} disabled={Object.values(shippingData).some(value => !value.trim())} className="w-full p-6 rounded-2xl bg-gradient-to-r from-[#D080A0] to-[#D080A0] font-black uppercase text-white mt-8 disabled:opacity-30 cursor-pointer shadow-[0_0_20px_rgba(208,128,160,0.4)]">Continuer vers le paiement</button>
          </div>
        )}

        {step === 4 && (
          <div className={`p-12 rounded-[50px] max-w-xl mx-auto text-center border-[#D080A0] animate-in zoom-in bg-[#D080A0] shadow-2xl ${cardBg}`}>
            <AlertTriangle size={60} className="text-[#D080A0] mx-auto mb-6" />
            <h2 className="text-3xl font-black italic uppercase mb-4 text-[#D080A0]">Paiement de la clé USB</h2>
            <p className={`font-bold mb-8 ${darkMode ? 'text-gray-300' : 'text-slate-700'}`}>Cette clé USB souvenir sera facturée 15,00 €.</p>
            <button disabled={loading} onClick={handlePayExtraUsb} className="w-full p-6 rounded-2xl bg-gradient-to-r from-[#D080A0] to-[#D080A0] font-black uppercase text-white flex items-center justify-center gap-2 tracking-widest text-xs cursor-pointer shadow-[0_0_20px_rgba(208,128,160,0.4)]">
              {loading ? <Loader2 className="animate-spin" size={18} /> : <><CreditCard size={18} /> Payer 15,00 € et Lancer</>}
            </button>
            <button onClick={() => setStep(1)} className={`w-full p-6 mt-4 font-black uppercase text-xs cursor-pointer bg-transparent border-none ${darkMode ? 'text-gray-400 hover:text-white' : 'text-slate-600 hover:text-slate-900'}`}>Annuler</button>
          </div>
        )}

        {step === 3 && (
          <div className="text-center">
            <div className={`max-w-md mx-auto p-14 rounded-[60px] shadow-2xl ${cardBg}`}>
              <h2 className="text-4xl font-black italic uppercase mb-8">{activeEventData?.eventName}</h2>
              <div className="bg-white p-8 rounded-[45px] inline-block mb-12 shadow-[0_0_30px_rgba(255,255,255,0.2)]">
                {typeof window !== "undefined" && <QRCodeSVG value={`${window.location.origin}/event/${activeEventId}`} size={220} />}
              </div>
              <Link href={`/admin/${activeEventId}/dashboard`} className="w-full py-6 flex items-center justify-center bg-gradient-to-r from-[#D080A0] to-[#D080A0] rounded-[30px] text-[11px] font-black uppercase tracking-[0.3em] no-underline text-white shadow-[0_0_25px_rgba(208,128,160,0.4)]">ACCÉDER RÉGIE →</Link>
            </div>
            <button onClick={() => setStep(0)} className={`mt-12 border-none bg-transparent cursor-pointer font-black uppercase text-[10px] italic ${darkMode ? 'text-gray-400 hover:text-white' : 'text-slate-600 hover:text-slate-900'}`}>Retour à l'accueil</button>
          </div>
        )}

      </div>

      {notify.show && (
        <div className={`fixed bottom-10 left-1/2 -translate-x-1/2 z-[300] flex items-center gap-3 px-8 py-4 rounded-full border border-[#D080A0] backdrop-blur-xl shadow-[0_0_30px_rgba(208,128,160,0.3)] animate-in slide-in-from-bottom-5 ${darkMode ? 'bg-[#170c2c] text-[#D080A0]' : 'bg-white text-[#D080A0]'}`}>
          <CheckCircle2 size={18} />
          <span className="text-[10px] font-black uppercase italic tracking-widest">{notify.msg}</span>
        </div>
      )}
    </main>
  );
}

export default function AdminPage() {
  return (
    <Suspense fallback={<div className="min-h-screen"></div>}>
      <AdminContent />
    </Suspense>
  );
}
