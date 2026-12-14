"use client";

import { useThemeMode } from "@/hooks/useThemeMode";
import { useState } from "react";
import { canManageEvent } from "@/lib/access.mjs";
import { db, auth } from "@/lib/firebase";
import { collection, query, where, getDocs } from "firebase/firestore";
import { useRouter } from "next/navigation";
import { Music, ArrowLeft, LoaderCircle, ArrowRight, Sun, Moon } from "lucide-react";
import Link from "next/link";

export default function JoinRegie() {
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [darkMode, setDarkMode] = useThemeMode();
  const router = useRouter();

  const toggleDarkMode = () => {
    const newMode = !darkMode;
    setDarkMode(newMode);
  };

  const handleJoin = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      await auth.authStateReady();
      const user = auth.currentUser;
      if (!user || user.isAnonymous) {
        router.replace("/login?redirect=%2Fadmin%2Fjoin");
        return;
      }
      const q = query(collection(db, "events"), where("djCode", "==", code.trim().toUpperCase()));
      const snap = await getDocs(q);

      if (snap.empty) return alert("Code DJ invalide ou inexistant.");
      const managed = snap.docs.filter(d => canManageEvent(d.data(), user.uid));
      if (managed.length === 1) {
        router.push(`/admin/${managed[0].id}/dashboard`);
      } else if (snap.docs.length === 1) {
        router.push(`/event/${snap.docs[0].id}`);
      } else {
        alert("Plusieurs soirées correspondent à ce code. Demande à l’organisateur le lien de la soirée.");
      }
    } catch (err) {
      console.error(err);
      alert("Une erreur est survenue.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className={`relative min-h-screen w-full flex flex-col items-center justify-center p-6 font-sans overflow-hidden transition-colors duration-300 ${
      darkMode ? 'bg-[#0f071e] text-white' : 'bg-[#f4f4f6] text-slate-900'
    }`}>
      {/* Halos lumineux d'ambiance */}
      <div className="absolute top-[-10%] left-[-10%] w-[500px] h-[500px] bg-[#D080A0] blur-[130px] rounded-full pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[500px] h-[500px] bg-[#D080A0] blur-[130px] rounded-full pointer-events-none" />

      {/* Bouton retour en haut à gauche */}
      <Link
        href="/admin" aria-label="Retour à mon espace"
        className={`absolute top-8 left-8 p-3 rounded-full border backdrop-blur-xl transition-all cursor-pointer shadow-lg active:scale-95 flex items-center justify-center ${
          darkMode 
            ? 'bg-white/10 hover:bg-white/20 border-white/15 text-white' 
            : 'bg-white hover:bg-slate-100 border-slate-300 text-slate-700'
        }`}
      >
        <ArrowLeft size={24} />
      </Link>

      {/* Bouton Toggle Mode en haut à droite */}
      <div className="absolute top-8 right-8 z-50">
        <button 
          onClick={toggleDarkMode}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-bold transition-all shadow-lg border backdrop-blur-xl cursor-pointer ${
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

      <div className="relative z-10 w-full max-w-md border p-6 sm:p-10 rounded-[40px] text-center bg-[var(--panel)] border-[var(--line)] text-[var(--ink)] shadow-xl">
        <div className="inline-flex p-4 bg-gradient-to-tr from-[#D080A0] to-[#D080A0] border border-[#D080A0] rounded-2xl mb-6 shadow-lg">
          <Music className="text-[#D080A0]" size={40} />
        </div>

        <h1 className="text-3xl font-black italic uppercase tracking-tight bg-gradient-to-r from-[#D080A0] via-[#D080A0] to-[#D080A0] bg-clip-text text-transparent mb-2">
          Rejoindre une soirée
        </h1>
        <p className="text-sm leading-6 mb-6 text-[var(--muted)]">
          Saisis le code DJ pour ouvrir la page invités. La régie est réservée aux organisateurs et collaborateurs autorisés.
        </p>

        <form onSubmit={handleJoin} className="space-y-6">
          <div className="relative">
            <input
              type="text"
              placeholder="EX: DJ-711"
              className={`w-full p-5 rounded-2xl border text-center text-xl font-black uppercase tracking-widest outline-none transition-all ${
                darkMode 
                  ? 'bg-white/10 border-white/15 text-white placeholder:text-white/20 focus:border-[#D080A0]' 
                  : 'bg-[#eaeaea]/60 border-slate-300 text-slate-900 placeholder:text-slate-400 focus:border-[#D080A0]'
              }`}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              required
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-4 bg-gradient-to-r from-[#D080A0] via-[#D080A0] to-[#D080A0] hover:from-[#D080A0] hover:to-[#D080A0] text-white rounded-2xl font-black uppercase text-xs tracking-widest shadow-lg border border-[#D080A0] transition-all cursor-pointer active:scale-95 flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {loading ? (
              <LoaderCircle className="animate-spin" size={20} />
            ) : (
              <>
                Ouvrir la soirée
                <ArrowRight size={16} />
              </>
            )}
          </button>
        </form>
      </div>
    </main>
  );
}