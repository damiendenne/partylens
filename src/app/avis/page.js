"use client";
import { useThemeMode } from "@/hooks/useThemeMode";
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { db } from '@/lib/firebase';
import { ensureGuestSession } from '@/lib/guestAuth';
import { collection, addDoc, serverTimestamp, query, orderBy, onSnapshot, limit } from 'firebase/firestore';
import { ArrowLeft, Star, Send, CheckCircle, MessageSquare, User, Loader2, Sun, Moon } from 'lucide-react';
import { Logo } from '@/components/logo';

export default function AvisPage() {
  const [darkMode, setDarkMode] = useThemeMode();
  const [rating, setRating] = useState(5);
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState("idle");
  const [feedbacks, setFeedbacks] = useState([]);

  // Lecture des avis en temps réel (limité aux 10 derniers)
  useEffect(() => {
    const q = query(collection(db, "publicFeedbacks"), orderBy("createdAt", "desc"), limit(10));
    const unsub = onSnapshot(q, (snap) => {
      setFeedbacks(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });
    return () => unsub();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!message.trim()) return;
    setStatus("loading");
    try {
      await ensureGuestSession();
      await addDoc(collection(db, "publicFeedbacks"), {
        name: name || "Anonyme",
        message: message,
        rating: rating,
        createdAt: serverTimestamp()
      });
      setStatus("success");
      setName(""); setMessage("");
      setTimeout(() => setStatus("idle"), 5000);
    } catch (error) {
      setStatus("idle");
      alert("Erreur lors de l'envoi.");
    }
  };

  return (
    <main className={`min-h-screen flex flex-col items-center px-6 py-16 font-sans relative transition-colors duration-300 ${
      darkMode 
        ? 'bg-[#0f071e] text-slate-100 selection:bg-[#D080A0] selection:text-white' 
        : 'bg-[#f4f4f6] text-slate-900 selection:bg-[#D080A0] selection:text-white'
    }`}>
      
      {/* BOUTON SWITCH MODE CLAIR / SOMBRE (FIXÉ EN HAUT À DROITE) */}
      <button 
        onClick={() => setDarkMode(!darkMode)}
        className={`absolute top-6 right-6 z-50 flex items-center gap-2 px-4 py-2 rounded-full text-xs font-bold transition-all shadow-md border ${
          darkMode 
            ? 'bg-white/10 text-[#D080A0] border-white/20 hover:bg-white/20' 
            : 'bg-[#eaeaea] text-slate-700 border-slate-300 hover:bg-[#dedede]'
        }`}
        aria-label="Changer le mode d'affichage"
      >
        {darkMode ? <Sun size={15} /> : <Moon size={15} />}
        <span>{darkMode ? "Mode Clair" : "Mode Sombre"}</span>
      </button>

      {/* BACKGROUND EFFECTS */}
      <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
        {darkMode ? (
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[1000px] h-[450px] bg-gradient-to-b from-[#D080A0] via-[#D080A0] to-transparent rounded-full blur-[120px]"></div>
        ) : (
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[1000px] h-[450px] bg-gradient-to-b from-[#D080A0] via-[#D080A0] to-transparent rounded-full blur-[100px]"></div>
        )}
      </div>

      <div className="relative z-10 w-full max-w-5xl flex flex-col items-center">
        
        {/* EN-TÊTE AVEC BOUTON RETOUR ET LOGO */}
        <div className="w-full flex justify-start mb-6">
          <Link 
            href="/" 
            onClick={(event) => {
              if (window.history.length > 1) {
                event.preventDefault();
                window.history.back();
              }
            }}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all shadow-sm border ${
              darkMode 
                ? 'bg-white/[0.04] text-white border-white/10 hover:bg-white/[0.08]' 
                : 'bg-[#eaeaea] text-slate-700 border-slate-300 hover:bg-[#dedede]'
            }`}
          >
            <ArrowLeft size={16} /> Accueil
          </Link>
        </div>

        <Logo className="mb-6" classNameLogo="w-24 md:w-32" classNameText="text-3xl md:text-4xl mt-4" />
        
        <h1 className={`text-2xl md:text-3xl font-extrabold tracking-tight text-center mb-10 ${darkMode ? 'text-white' : 'text-slate-900'}`}>
          Votre avis nous intéresse
        </h1>

        <section className={`mb-8 w-full rounded-3xl border p-6 md:p-8 shadow-lg ${
          darkMode ? 'border-white/10 bg-[#170c2c]/85 text-white' : 'border-slate-300 bg-white text-slate-900'
        }`} aria-labelledby="google-reviews-title">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-4">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-slate-200 bg-white shadow-sm" aria-hidden="true">
                <svg viewBox="0 0 48 48" className="h-6 w-6">
                  <path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.8 6.1-15z" />
                  <path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.9l-6.6-5.1c-1.8 1.2-4.1 1.9-6.9 1.9-5.3 0-9.8-3.6-11.4-8.4H5.8v5.3C9.2 39.5 16 44 24 44z" />
                  <path fill="#FBBC05" d="M12.6 27.5a12.1 12.1 0 0 1 0-7.7v-5.3H5.8a20 20 0 0 0 0 18.3z" />
                  <path fill="#EA4335" d="M24 11.4c3 0 5.7 1 7.8 3.1l5.8-5.8C34.1 5.3 29.5 3.4 24 3.4 16 3.4 9.2 7.9 5.8 14.5l6.8 5.3c1.6-4.8 6.1-8.4 11.4-8.4z" />
                </svg>
              </span>
              <div>
                <h2 id="google-reviews-title" className="text-lg font-black">Nos avis Google</h2>
                <p className={`mt-1 max-w-xl text-sm leading-6 ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
                  Consultez les avis publiés sur la fiche Google de PartyLens, ou partagez votre expérience sur Google.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-3 sm:shrink-0">
              <a
                href="https://g.page/r/Cb87GtRdn0tqEBM"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center rounded-xl border border-[#D080A0] px-5 py-3 text-xs font-black text-[#A04070] transition hover:bg-[#D080A0]/10"
              >
                Voir les avis Google
              </a>
              <a
                href="https://g.page/r/Cb87GtRdn0tqEBM/review"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center rounded-xl bg-[#D080A0] px-5 py-3 text-xs font-black text-white transition hover:brightness-105"
              >
                Laisser un avis
              </a>
            </div>
          </div>
        </section>

        <div className="w-full grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
          
          {/* FORMULAIRE DE DÉPÔT D'AVIS */}
          <div className={`w-full rounded-3xl p-8 md:p-10 backdrop-blur-xl shadow-xl ${
            darkMode 
              ? 'bg-[#170c2c]/80 border border-white/10 shadow-2xl' 
              : 'bg-[#eaeaea]/80 border border-slate-300/80 shadow-slate-300/30'
          }`}>
            {status === "success" ? (
              <div className="text-center py-12 space-y-4">
                <CheckCircle size={56} className="text-[#D080A0] mx-auto animate-bounce drop-shadow-[0_0_15px_rgba(52,211,153,0.5)]" />
                <h3 className={`text-xl font-bold ${darkMode ? 'text-white' : 'text-slate-900'}`}>Merci pour votre retour !</h3>
                <p className={`text-xs leading-relaxed ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>Votre message est désormais visible par la communauté.</p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5">
                
                {/* SÉLECTION NOTE (ÉTOILES) */}
                <div className="flex flex-col items-center gap-2 mb-4">
                  <span className={`text-xs font-bold uppercase tracking-wider ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>Votre note globale</span>
                  <div className={`flex justify-center gap-2 p-3 rounded-xl border ${
                    darkMode ? 'bg-white/[0.02] border-white/5' : 'bg-[#f4f4f6] border-slate-300/60'
                  }`}>
                    {[1, 2, 3, 4, 5].map(s => (
                      <Star 
                        key={s} 
                        size={28} 
                        onClick={() => setRating(s)} 
                        fill={s <= rating ? "#D080A0" : "none"} 
                        className={`cursor-pointer transition-all hover:scale-110 ${s <= rating ? "text-[#D080A0] drop-shadow-[0_0_8px_rgba(208,128,160,0.6)]" : darkMode ? "text-white/30" : "text-slate-300"}`} 
                      />
                    ))}
                  </div>
                </div>

                <div className="relative">
                  <User className={`absolute left-4 top-3.5 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`} size={18} />
                  <input 
                    type="text" 
                    placeholder="Votre Nom ou Pseudonyme" 
                    value={name} 
                    onChange={e => setName(e.target.value)} 
                    className={`w-full pl-12 pr-4 py-3.5 rounded-xl outline-none transition-all text-xs font-medium border ${
                      darkMode 
                        ? 'bg-white/[0.02] border-white/10 text-white placeholder-slate-400 focus:border-[#D080A0]' 
                        : 'bg-[#f4f4f6] border-slate-300 text-slate-900 placeholder-slate-500 focus:border-[#D080A0]'
                    }`} 
                  />
                </div>

                <textarea 
                  required 
                  placeholder="Partagez votre expérience PartyLens..." 
                  rows={4} 
                  value={message} 
                  onChange={e => setMessage(e.target.value)} 
                  className={`w-full p-4 rounded-xl outline-none transition-all resize-none text-xs font-medium border ${
                    darkMode 
                      ? 'bg-white/[0.02] border-white/10 text-white placeholder-slate-400 focus:border-[#D080A0]' 
                      : 'bg-[#f4f4f6] border-slate-300 text-slate-900 placeholder-slate-500 focus:border-[#D080A0]'
                  }`} 
                />

                <button 
                  type="submit" 
                  disabled={status === "loading"}
                  className="w-full bg-gradient-to-r from-[#D080A0] to-[#D080A0] text-white py-3.5 px-6 rounded-xl font-bold tracking-wide text-xs shadow-lg shadow-[#D080A0]/20 hover:brightness-105 active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {status === "loading" ? (
                    <>
                      <Loader2 size={16} className="animate-spin" /> Envoi en cours...
                    </>
                  ) : (
                    <>
                      <Send size={16} /> Envoyer mon avis
                    </>
                  )}
                </button>
              </form>
            )}
          </div>

          {/* LISTE DES DERNIERS AVIS */}
          <div className="space-y-4">
            <h2 className={`text-lg font-bold flex items-center gap-2 ${darkMode ? 'text-white' : 'text-slate-900'}`}>
              <MessageSquare className="text-[#D080A0]" size={18} /> Les derniers retours
            </h2>
            
            <div className="max-h-[520px] overflow-y-auto pr-2 space-y-4 custom-scrollbar">
              {feedbacks.length === 0 ? (
                <div className={`p-6 rounded-2xl text-center border shadow-sm ${
                  darkMode ? 'bg-white/[0.02] border-white/5 text-slate-400' : 'bg-[#eaeaea] border-slate-300/60 text-slate-600'
                }`}>
                  <p className="text-xs italic">Aucun avis publié pour le moment. Soyez le premier !</p>
                </div>
              ) : (
                feedbacks.map(f => (
                  <div key={f.id} className={`p-6 rounded-2xl transition-all shadow-sm ${
                    darkMode 
                      ? 'bg-white/[0.02] border border-white/5' 
                      : 'bg-[#eaeaea] border border-slate-300/60'
                  }`}>
                    <div className="flex justify-between items-start mb-3">
                      <div className="flex items-center gap-3">
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                          darkMode 
                            ? 'bg-[#D080A0] border border-[#D080A0] text-[#D080A0]' 
                            : 'bg-[#D080A0] border border-[#D080A0] text-[#D080A0]'
                        }`}>
                          <User size={14} />
                        </div>
                        <span className={`font-bold text-xs ${darkMode ? 'text-white' : 'text-slate-900'}`}>{f.name}</span>
                      </div>
                      <div className="flex gap-1 text-[#D080A0]">
                        {[...Array(f.rating || 5)].map((_, i) => (
                          <Star key={i} size={13} fill="currentColor" />
                        ))}
                      </div>
                    </div>
                    <p className={`text-xs leading-relaxed italic ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>"{f.message}"</p>
                  </div>
                ))
              )}
            </div>
          </div>

        </div>
      </div>

      {/* FOOTER */}
      <footer className={`mt-20 pt-8 relative z-10 w-full text-center border-t max-w-5xl ${darkMode ? 'border-white/10 text-slate-500' : 'border-slate-300 text-slate-500'}`}>
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pb-6">
          <p className="text-xs">© 2026 PartyLens. Tous droits réservés.</p>
          <div className={`flex items-center gap-6 text-xs ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>
            <Link href="/mentions-legales" className="hover:underline">Mentions légales</Link>
            <Link href="/cgv" className="hover:underline">CGV</Link>
            <Link href="/avis" className="hover:underline">Avis clients</Link>
          </div>
        </div>
      </footer>

      <style jsx>{`
        .custom-scrollbar::-webkit-scrollbar { width: 6px; } 
        .custom-scrollbar::-webkit-scrollbar-track { background: rgba(255, 255, 255, 0.02); border-radius: 10px; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(249, 115, 22, 0.4); border-radius: 10px; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: rgba(249, 115, 22, 0.7); }
      `}</style>
    </main>
  );
}
