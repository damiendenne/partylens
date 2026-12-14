"use client";

import { useThemeMode } from "@/hooks/useThemeMode";
import { useMemo, useRef, useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import { db, auth, storage } from "@/lib/firebase";
import { ref, getDownloadURL } from "firebase/storage";
import { canManageEvent } from "@/lib/access.mjs";
import { doc, updateDoc, onSnapshot } from "firebase/firestore";
import { onAuthStateChanged } from "firebase/auth";
import { ArrowLeft, Baby, Cake, Check, Heart, Star, Loader2, Sun, Moon } from "lucide-react";
import { Logo } from "@/components/logo";

const CATEGORIES = [
  { id: "all", name: "Tous", icon: <Star size={14} /> },
  { id: "mariage", name: "Mariage", icon: <Heart size={14} /> },
  { id: "anniversaire", name: "Anniversaire", icon: <Cake size={14} /> },
  { id: "bapteme", name: "Baptême", icon: <Baby size={14} /> },
  { id: "fete", name: "Fête", icon: <Star size={14} /> },
];

// Resolve only the cards near the viewport, with the current Firebase App Check session.
function Preview({ item, onSelect, disabled, label, loading }) {
  const box = useRef(null);
  const [url, setUrl] = useState("");
  const [status, setStatus] = useState("waiting");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    let observer;
    const load = async () => {
      observer?.disconnect();
      try {
        const image = await getDownloadURL(ref(storage, item.path));
        if (!cancelled) setUrl(image);
      } catch {
        if (!cancelled) setStatus("failed");
      }
    };
    if (typeof IntersectionObserver === "undefined") load();
    else {
      observer = new IntersectionObserver(entries => {
        if (entries.some(entry => entry.isIntersecting)) load();
      }, { rootMargin: "300px" });
      observer.observe(box.current);
    }
    return () => { cancelled = true; observer?.disconnect(); };
  }, [item.path, attempt]);

  const retry = () => {
    setStatus("waiting");
    setUrl("");
    setAttempt(n => n + 1);
  };
  return <>
    <div ref={box} className="relative grid aspect-video place-items-center bg-[var(--inset)] overflow-hidden">
      {status === "failed" ? <button className="p-3 text-sm underline" onClick={retry}>Aperçu indisponible · Réessayer</button> : <>
        {status === "waiting" && <Loader2 className="animate-spin" aria-label="Chargement" />}
        {url && <img src={url} alt={item.name} onLoad={() => setStatus("ready")} onError={() => setStatus("failed")}
          className="absolute inset-0 h-full w-full object-cover" />}
      </>}
      <span className="absolute right-4 top-4 rounded-full bg-[#D080A0] px-4 py-1.5 text-[10px] font-black">GRATUIT</span>
    </div>
    <div className="p-6">
      <h2 className="text-xl font-black uppercase italic">{item.name}</h2>
      <button onClick={() => onSelect(item, url)} disabled={disabled || status !== "ready"}
        className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#D080A0] py-4 text-xs font-black uppercase disabled:opacity-50">
        {loading ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
        {status === "failed" ? "Indisponible" : loading ? "Application…" : label}
      </button>
    </div>
  </>;
}

const generateCatalogue = () => {
  const themes = [
    { id: "mariage", label: "Mariage" },
    { id: "anniversaire", label: "Anniversaire" },
    { id: "bapteme", label: "Baptême" },
    { id: "fete", label: "Fête" },
  ];

  const catalogue = [];

  themes.forEach((theme) => {
    for (let i = 1; i <= 5; i++) {
      catalogue.push({
        id: `${theme.id}_free_${i}`,
        name: `${theme.label} ${i}`,
        cat: theme.id,
        path: `designs/${theme.id}/free/${i}.jpg`,
      });
    }

    for (let i = 1; i <= 13; i++) {
      catalogue.push({
        id: `${theme.id}_premium_${i}`,
        name: `${theme.label} ${i + 5}`,
        cat: theme.id,
        path: `designs/${theme.id}/premium/${i}.jpg`,
      });
    }
  });

  return catalogue;
};

const DATA = generateCatalogue();

function CatalogueContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const eventId = searchParams.get("eventId");

  const [user, setUser] = useState(null);
  const [eventData, setEventData] = useState(null);
  const [filter, setFilter] = useState("all");
  const canEdit = canManageEvent(eventData, user?.uid);
  const [loadingId, setLoadingId] = useState(null);
  const [darkMode, setDarkMode] = useThemeMode();

  const toggleDarkMode = () => {
    const newMode = !darkMode;
    setDarkMode(newMode);
  };

  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
    });

    setEventData(null);
    if (eventId) {
      const unsubEvent = onSnapshot(doc(db, "events", eventId), (snap) => {
        setEventData(snap.exists() ? snap.data() : null);
      });

      return () => {
        unsubAuth();
        unsubEvent();
      };
    }

    return () => unsubAuth();
  }, [eventId]);

  const items = useMemo(() => {
    return filter === "all" ? DATA : DATA.filter((item) => item.cat === filter);
  }, [filter]);

  const handleSelect = async (item, url) => {
    if (!eventId) return router.push("/admin");
    if (!canEdit || user.isAnonymous || !url || loadingId) return;

    setLoadingId(item.id);

    try {
      const eventRef = doc(db, "events", eventId);

      await updateDoc(eventRef, {
        frameUrl: url,
        backgroundUrl: url,
        designId: item.id,
      });

      router.push(`/admin/${eventId}/dashboard`);
    } catch (e) {
      alert("Erreur lors de la sélection");
    } finally {
      setLoadingId(null);
    }
  };

  return (
    <main className={`min-h-screen p-6 md:p-12 relative overflow-x-hidden font-sans transition-colors duration-300 ${
      darkMode ? 'bg-[#0f071e] text-slate-100' : 'bg-[#f4f4f6] text-slate-900'
    }`}>
      
      {/* ARRIÈRE-PLAN LUMINEUX ET DÉGRADÉS */}
      <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
        {darkMode ? (
          <>
            <div className="absolute top-[10%] left-1/2 -translate-x-1/2 w-[800px] h-[500px] bg-gradient-to-r from-[#D080A0] via-[#D080A0] to-transparent rounded-full blur-[140px]"></div>
          </>
        ) : (
          <>
            <div className="absolute top-[10%] left-1/2 -translate-x-1/2 w-[800px] h-[500px] bg-gradient-to-r from-[#D080A0] via-[#D080A0] to-transparent rounded-full blur-[120px]"></div>
          </>
        )}
      </div>

      <div className="w-full max-w-7xl mx-auto relative z-10">
        
        {/* BARRE SUPÉRIEURE (BOUTON RETOUR & TOGGLE MODE) */}
        <div className="mb-8 flex items-center justify-between">
          <Link
            href={eventId ? `/admin/${eventId}/dashboard` : "/admin"}
            className={`inline-flex items-center gap-2 text-[11px] font-black uppercase tracking-wider px-4 py-2.5 rounded-2xl border backdrop-blur-xl shadow-md transition-all active:scale-95 ${
              darkMode 
                ? 'bg-white/10 hover:bg-white/20 border-white/20 text-white/80 hover:text-white' 
                : 'bg-[#eaeaea] hover:bg-[#dedede] border-slate-300 text-slate-700'
            }`}
          >
            <ArrowLeft size={16} />
            RETOUR {eventId ? "DASHBOARD" : "ADMIN"}
          </Link>

          <button 
            onClick={toggleDarkMode}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-bold transition-all shadow-lg border backdrop-blur-xl ${
              darkMode 
                ? 'bg-white/10 text-[#D080A0] border-white/20 hover:bg-white/20' 
                : 'bg-[#eaeaea] text-slate-700 border-slate-300 hover:bg-[#dedede]'
            }`}
            aria-label="Changer le mode d'affichage"
          >
            {darkMode ? <Sun size={16} /> : <Moon size={16} />}
            <span className="text-[10px] uppercase tracking-wider">{darkMode ? "Clair" : "Sombre"}</span>
          </button>
        </div>

        {/* HEADER */}
        <header className="mb-10 text-left">
          <div className="mb-6">
            <Logo className="drop-shadow-md" classNameLogo="w-20 md:w-24" classNameText="text-2xl md:text-3xl mt-3" />
          </div>

          <h1 className="text-4xl md:text-6xl font-black italic uppercase tracking-tight">
            CATALOGUE <span className="bg-gradient-to-r from-[#D080A0] via-[#D080A0] to-[#D080A0] bg-clip-text text-transparent">CADRES</span>
          </h1>

          <p className={`mt-2 text-[11px] font-black uppercase tracking-[0.25em] ${darkMode ? 'text-[#D080A0]' : 'text-[#D080A0]'}`}>
            Tous les cadres sont 100% gratuits
          </p>
        </header>

        {/* ONGLETS CATEGORIES */}
        <div className="mb-10 flex flex-wrap gap-3">
          {CATEGORIES.map((category) => (
            <button
              key={category.id}
              onClick={() => setFilter(category.id)}
              className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-black uppercase text-[11px] tracking-wider transition-all border cursor-pointer ${
                filter === category.id
                  ? "bg-gradient-to-r from-[#D080A0] to-[#D080A0] border-[#D080A0] text-white shadow-lg scale-105"
                  : darkMode
                    ? "bg-white/10 border-white/15 text-white/70 hover:bg-white/20 hover:text-white backdrop-blur-md"
                    : "bg-[#eaeaea] border-slate-300 text-slate-700 hover:bg-[#dedede]"
              }`}
            >
              {category.icon} {category.name}
            </button>
          ))}
        </div>

        {/* GRILLE DES CADRES */}
        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          {items.map((item) => {
            return (
              <div
                key={item.id}
                className={`overflow-hidden rounded-[36px] border backdrop-blur-2xl shadow-xl transition-all hover:scale-[1.01] ${
                  darkMode 
                    ? 'border-white/15 bg-white/[0.07] hover:border-white/30 hover:shadow-[0_20px_60px_rgba(208,128,160,0.2)]' 
                    : 'border-slate-300/80 bg-white/70 hover:border-slate-400 shadow-slate-200'
                }`}
              >
                <Preview item={item} loading={loadingId === item.id}
                  label={eventId ? "Sélectionner" : "Choisir une soirée"}
                  disabled={loadingId !== null || (!!eventId && (!canEdit || user?.isAnonymous))}
                  onSelect={handleSelect} />
              </div>
            );
          })}
        </div>
      </div>
    </main>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#0f071e]" />}>
      <CatalogueContent />
    </Suspense>
  );
}
