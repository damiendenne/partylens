"use client";
import { useThemeMode } from "@/hooks/useThemeMode";
import { useState, useEffect, Suspense } from 'react';
import { auth, db } from '@/lib/firebase';
import { createUserWithEmailAndPassword, GoogleAuthProvider, signInWithPopup, onAuthStateChanged, updateProfile, browserLocalPersistence, setPersistence } from 'firebase/auth';
import { doc, setDoc, getDoc } from 'firebase/firestore';
import { useRouter, useSearchParams } from 'next/navigation';
import { Loader2, MapPin, Phone, Lock, Mail, User, Music, Hash, ArrowRight, Sun, Moon } from 'lucide-react';
import Link from 'next/link';
import { Logo } from '@/components/logo';

// 1. Contenu du formulaire recevant l'état darkMode
function RegisterContent({ darkMode }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [googleUser, setGoogleUser] = useState(null);
  const [role, setRole] = useState('organisateur'); 

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [djCodeInput, setDjCodeInput] = useState('');
  
  const [addressSearch, setAddressSearch] = useState('');
  const [street, setStreet] = useState('');
  const [zip, setZip] = useState('');
  const [city, setCity] = useState('');
  const [suggestions, setSuggestions] = useState([]);

  useEffect(() => {
    if (searchParams.get('completeProfile') !== 'google') return undefined;
    return onAuthStateChanged(auth, async (user) => {
      if (!user?.providerData?.some((provider) => provider.providerId === 'google.com')) return;
      const existing = await getDoc(doc(db, 'users', user.uid));
      if (existing.exists()) {
        const data = existing.data();
        const redirect = searchParams.get('redirect');
        window.location.href = redirect || (data.isStandalone && !data.plan ? '/admin/plan-selection' : '/admin');
        return;
      }
      setGoogleUser(user);
      setEmail(user.email || '');
    });
  }, [searchParams]);

  useEffect(() => {
    if (addressSearch.length > 5 && street === '') {
      const timer = setTimeout(async () => {
        try {
          const res = await fetch(`https://api-adresse.data.gouv.fr/search/?q=${encodeURIComponent(addressSearch)}&limit=5`);
          const data = await res.json();
          setSuggestions(data.features || []);
        } catch (e) { 
          console.error(e); 
        }
      }, 300);
      return () => clearTimeout(timer);
    } else { 
      setSuggestions([]); 
    }
  }, [addressSearch, street]);

  const handleSelectAddress = (s) => {
    setStreet(s.properties.name);
    setZip(s.properties.postcode);
    setCity(s.properties.city);
    setAddressSearch(s.properties.label);
    setSuggestions([]);
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    if (!googleUser && password !== confirmPassword) return alert("Les mots de passe ne sont pas identiques !");
    if (!city) return alert("Veuillez choisir une adresse valide dans la liste déroulante !");

    setLoading(true);
    try {
      await setPersistence(auth, browserLocalPersistence);
      const res = googleUser
        ? { user: googleUser }
        : await createUserWithEmailAndPassword(auth, email, password);
      if (googleUser && googleUser.displayName) await updateProfile(googleUser, { displayName: googleUser.displayName });
      
      const isStandalone = role === 'dj' || (role === 'organisateur' && !djCodeInput);

      await setDoc(doc(db, "users", res.user.uid), {
        email,
        phone,
        address: { street, zip, city },
        role: role,
        isStandalone: isStandalone,
        linkedDjCode: djCodeInput || null,
        plan: "", 
        createdAt: new Date()
      });
      const idToken = await auth.currentUser?.getIdToken();
      fetch('/api/send-welcome-email', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` }, body: JSON.stringify({ email, name: '' }) }).catch(() => {});

      const redirect = searchParams.get('redirect');
      window.location.href = email.trim().toLowerCase() === FREE_OWNER_EMAIL
        ? '/admin'
        : isStandalone
        ? `/admin/plan-selection${searchParams.get('demo') === 'true' ? '?trial=1' : ''}`
        : (redirect || '/admin');
    } catch (err) {
      const message = err?.code === 'auth/email-already-in-use'
        ? 'Cette adresse e-mail est déjà inscrite. Utilisez la page Connexion ou une autre adresse.'
        : err?.code === 'auth/invalid-email'
          ? 'Veuillez saisir une adresse e-mail valide.'
          : err?.code === 'auth/weak-password'
            ? 'Le mot de passe doit contenir au moins 6 caractères.'
            : err.message;
      alert("Erreur lors de l'inscription : " + message);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleRegister = async () => {
    setGoogleLoading(true);
    try {
      await setPersistence(auth, browserLocalPersistence);
      const credential = await signInWithPopup(auth, new GoogleAuthProvider());
      const existing = await getDoc(doc(db, 'users', credential.user.uid));
      if (existing.exists()) {
        const data = existing.data();
        const redirect = searchParams.get('redirect');
        window.location.href = redirect || (data.isStandalone && !data.plan ? '/admin/plan-selection' : '/admin');
        return;
      }
      setGoogleUser(credential.user);
      setEmail(credential.user.email || '');
    } catch (error) {
      if (error.code !== 'auth/popup-closed-by-user') alert(error.message || "La création du compte Google a échoué.");
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <div className={`glass-card w-full max-w-xl p-8 sm:p-10 rounded-[40px] border relative z-10 backdrop-blur-2xl transition-all my-8 ${
      darkMode 
        ? 'bg-[#170c2c]/80 border-white/20 text-slate-100 shadow-[0_20px_50px_rgba(0,0,0,0.5)]' 
        : 'bg-[#eaeaea]/90 border-slate-300 text-slate-900 shadow-slate-300/40'
    }`}>
      
      {/* En-tête */}
      <div className="text-center mb-8">
        <Logo className="mx-auto mb-4" classNameLogo="w-20 md:w-24" classNameText="text-2xl md:text-3xl mt-3" />
        <h1 className={`text-3xl sm:text-4xl font-black italic uppercase tracking-tight ${darkMode ? 'text-white' : 'text-slate-900'}`}>
          Inscription
        </h1>
        <p className={`text-[10px] font-black uppercase tracking-[0.3em] mt-1 ${darkMode ? 'text-[#D080A0]' : 'text-[#D080A0]'}`}>
          Rejoignez l&apos;expérience PartyLens
        </p>
      </div>

      {false && <div className="flex justify-center gap-4 mb-8">
        <button 
          type="button" 
          onClick={() => setRole('organisateur')} 
          className={`flex-1 py-4 rounded-2xl font-black uppercase text-[10px] tracking-widest border transition-all flex flex-col items-center gap-2 cursor-pointer ${
            role === 'organisateur' 
              ? 'bg-gradient-to-r from-[#D080A0] to-[#D080A0] text-white border-[#D080A0] shadow-[0_0_20px_rgba(208,128,160,0.3)] scale-[1.02]' 
              : darkMode 
                ? 'bg-white/5 text-gray-300 border-white/10 hover:border-white/30 hover:text-white' 
                : 'bg-[#dedede] text-slate-700 border-slate-300 hover:border-slate-400 hover:text-slate-900'
          }`}
        >
          <User size={18} /> ORGANISATEUR
        </button>

        <button 
          type="button" 
          onClick={() => setRole('dj')} 
          className={`flex-1 py-4 rounded-2xl font-black uppercase text-[10px] tracking-widest border transition-all flex flex-col items-center gap-2 cursor-pointer ${
            role === 'dj' 
              ? 'bg-gradient-to-r from-[#D080A0] to-[#D080A0] text-white border-[#D080A0] shadow-[0_0_20px_rgba(208,128,160,0.3)] scale-[1.02]' 
              : darkMode 
                ? 'bg-white/5 text-gray-300 border-white/10 hover:border-white/30 hover:text-white' 
                : 'bg-[#dedede] text-slate-700 border-slate-300 hover:border-slate-400 hover:text-slate-900'
          }`}
        >
          <Music size={18} /> PRESTATAIRE / DJ
        </button>
      </div>}

      {!googleUser && (
        <>
          <button type="button" onClick={handleGoogleRegister} disabled={googleLoading || loading} className="google-auth-button mb-5 flex w-full items-center justify-center gap-3 rounded-2xl px-4 py-4 text-sm font-semibold transition disabled:opacity-60">
            {googleLoading ? <Loader2 className="animate-spin" size={18} /> : <GoogleMark />}
            Continuer avec Google
          </button>
          <div className="mb-5 flex items-center gap-3 text-xs text-slate-400"><span className="h-px flex-1 bg-current opacity-30" />ou créer un compte avec votre e-mail<span className="h-px flex-1 bg-current opacity-30" /></div>
        </>
      )}
      {googleUser && <p className="mb-5 rounded-xl border border-[#D080A0]/40 bg-[#D080A0]/10 p-4 text-sm text-white">Google connecté : {googleUser.email}. Complète tes coordonnées pour finaliser ton compte PartyLens.</p>}

      {/* Formulaire */}
      <form onSubmit={handleRegister} className="space-y-4">
        
        {/* Email */}
        <div className="relative">
          <Mail className={`absolute left-5 top-1/2 -translate-y-1/2 ${darkMode ? 'text-gray-400' : 'text-slate-500'}`} size={18} />
          <input 
            type="email" 
            placeholder="EMAIL" 
            required 
            readOnly={!!googleUser}
            className={`input-style ${darkMode ? 'bg-black/40 border-white/15 text-white' : 'bg-white border-slate-300 text-slate-900 shadow-sm'}`} 
            value={email} 
            onChange={(e) => setEmail(e.target.value)} 
          />
        </div>

        {/* Mots de passe */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="relative">
            <Lock className={`absolute left-5 top-1/2 -translate-y-1/2 ${darkMode ? 'text-gray-400' : 'text-slate-500'}`} size={18} />
            <input 
              type="password" 
              placeholder="MOT DE PASSE" 
              required={!googleUser}
              disabled={!!googleUser}
              className={`input-style ${darkMode ? 'bg-black/40 border-white/15 text-white' : 'bg-white border-slate-300 text-slate-900 shadow-sm'}`} 
              value={password} 
              onChange={(e) => setPassword(e.target.value)} 
            />
          </div>
          <div className="relative">
            <Lock className={`absolute left-5 top-1/2 -translate-y-1/2 ${darkMode ? 'text-gray-400' : 'text-slate-500'}`} size={18} />
            <input 
              type="password" 
              placeholder="CONFIRMATION" 
              required={!googleUser}
              disabled={!!googleUser}
              className={`input-style ${darkMode ? 'bg-black/40 border-white/15 text-white' : 'bg-white border-slate-300 text-slate-900 shadow-sm'}`} 
              value={confirmPassword} 
              onChange={(e) => setConfirmPassword(e.target.value)} 
            />
          </div>
        </div>

        {/* Téléphone */}
        <div className="relative">
          <Phone className={`absolute left-5 top-1/2 -translate-y-1/2 ${darkMode ? 'text-gray-400' : 'text-slate-500'}`} size={18} />
          <input 
            type="tel" 
            placeholder="TÉLÉPHONE" 
            required 
            className={`input-style ${darkMode ? 'bg-black/40 border-white/15 text-white' : 'bg-white border-slate-300 text-slate-900 shadow-sm'}`} 
            value={phone} 
            onChange={(e) => setPhone(e.target.value)} 
          />
        </div>

        {/* Code DJ (Organisateur uniquement) */}
        {role === 'organisateur' && (
          <div className="relative transition-all animate-in fade-in duration-200">
            <Hash className="absolute left-5 top-1/2 -translate-y-1/2 text-[#D080A0]" size={18} />
            <input 
              type="text" 
              placeholder="CODE DJ (OPTIONNEL - POUR COMPTE GRATUIT)" 
              className={`input-style border-[#D080A0] focus:border-[#D080A0] ${darkMode ? 'bg-black/40 text-white placeholder:text-[#D080A0]' : 'bg-white text-slate-900 placeholder:text-[#D080A0] shadow-sm'}`} 
              value={djCodeInput} 
              onChange={(e) => setDjCodeInput(e.target.value)} 
            />
          </div>
        )}

        {/* Adresse */}
        <div className="relative">
          <MapPin className={`absolute left-5 top-1/2 -translate-y-1/2 ${darkMode ? 'text-gray-400' : 'text-slate-500'}`} size={18} />
          <input 
            type="text" 
            placeholder="RECHERCHE TON ADRESSE" 
            required 
            className={`input-style ${darkMode ? 'bg-black/40 border-white/15 text-white' : 'bg-white border-slate-300 text-slate-900 shadow-sm'}`} 
            value={addressSearch} 
            onChange={(e) => { setAddressSearch(e.target.value); setStreet(''); }} 
          />
          
          {/* Menu suggestions adresse */}
          {suggestions.length > 0 && (
            <div className={`absolute z-50 w-full mt-2 border rounded-2xl overflow-hidden shadow-2xl backdrop-blur-xl ${
              darkMode ? 'bg-[#18082e] border-white/20 text-white' : 'bg-white border-slate-300 text-slate-900'
            }`}>
              {suggestions.map((s, i) => (
                <div 
                  key={i} 
                  onClick={() => handleSelectAddress(s)} 
                  className={`p-4 cursor-pointer text-[10px] font-bold uppercase border-b transition-colors ${
                    darkMode ? 'hover:bg-[#D080A0] border-white/10' : 'hover:bg-[#D080A0] border-slate-200'
                  }`}
                >
                  {s.properties.label}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Code postal et Ville */}
        <div className="grid grid-cols-2 gap-4">
          <input 
            type="text" 
            placeholder="CODE POSTAL" 
            required 
            className={`input-style !pl-5 ${darkMode ? 'bg-white/[0.02] border-white/15 text-white/70' : 'bg-slate-200 border-slate-300 text-slate-700'}`} 
            value={zip} 
            readOnly 
          />
          <input 
            type="text" 
            placeholder="VILLE" 
            required 
            className={`input-style !pl-5 ${darkMode ? 'bg-white/[0.02] border-white/15 text-white/70' : 'bg-slate-200 border-slate-300 text-slate-700'}`} 
            value={city} 
            readOnly 
          />
        </div>

        {/* Bouton de validation */}
        <button 
          type="submit" 
          disabled={loading} 
          className="w-full py-5 bg-gradient-to-r from-[#D080A0] via-[#D080A0] to-[#D080A0] hover:from-[#D080A0] hover:to-[#D080A0] rounded-2xl font-black uppercase text-xs tracking-[0.25em] shadow-[0_0_25px_rgba(208,128,160,0.4)] border border-[#D080A0] text-white cursor-pointer active:scale-95 transition-all flex justify-center items-center gap-2 mt-6 disabled:opacity-50"
        >
          {loading ? (
            <Loader2 className="animate-spin" size={20} />
          ) : (
            <>
              {googleUser ? 'FINALISER MON COMPTE' : 'CRÉER MON COMPTE'}
              <ArrowRight size={16} />
            </>
          )}
        </button>
      </form>

      {/* Lien de redirection connexion */}
      <Link 
        href="/login" 
        className={`block text-center mt-6 text-[10px] uppercase font-black tracking-widest no-underline italic transition-colors ${
          darkMode ? 'text-[#D080A0] hover:text-white' : 'text-[#D080A0] hover:text-slate-900'
        }`}
      >
        Vous avez déjà un compte ? → Connexion
      </Link>
    </div>
  );
}

function GoogleMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 48 48" className="h-5 w-5 shrink-0">
      <path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.8 6.1-15z" />
      <path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.9l-6.6-5.1c-1.8 1.2-4.1 1.9-6.9 1.9-5.3 0-9.8-3.6-11.4-8.4H5.8v5.3C9.2 39.5 16 44 24 44z" />
      <path fill="#FBBC05" d="M12.6 27.5a12.1 12.1 0 0 1 0-7.7v-5.3H5.8a20 20 0 0 0 0 18.3z" />
      <path fill="#EA4335" d="M24 11.4c3 0 5.7 1 7.8 3.1l5.8-5.8C34.1 5.3 29.5 3.4 24 3.4 16 3.4 9.2 7.9 5.8 14.5l6.8 5.3c1.6-4.8 6.1-8.4 11.4-8.4z" />
    </svg>
  );
}

// 2. Page principale gérant l'état global du mode clair / sombre
export default function RegisterPage() {
  const [darkMode, setDarkMode] = useThemeMode();

  return (
    <main className={`register-page ${darkMode ? 'register-dark' : 'register-light'} min-h-screen flex items-center justify-center p-6 font-sans relative overflow-hidden transition-colors duration-300 ${
      darkMode 
        ? 'bg-gradient-to-b from-[#2d104d] via-[#210a3b] to-[#140427] text-white selection:bg-[#D080A0] selection:text-white' 
        : 'bg-[#f4f4f6] text-slate-900 selection:bg-[#D080A0] selection:text-white'
    }`}>
      
      {/* BOUTON SWITCH MODE CLAIR / SOMBRE (FIXÉ EN HAUT À DROITE) */}
      <button 
        onClick={() => setDarkMode(!darkMode)}
        className={`absolute top-6 right-6 z-50 flex items-center gap-2 px-4 py-2 rounded-full text-xs font-bold transition-all shadow-md border cursor-pointer ${
          darkMode 
            ? 'bg-white/10 text-[#D080A0] border-white/20 hover:bg-white/20' 
            : 'bg-[#eaeaea] text-slate-700 border-slate-300 hover:bg-[#dedede]'
        }`}
        aria-label="Changer le mode d'affichage"
      >
        {darkMode ? <Sun size={15} /> : <Moon size={15} />}
        <span>{darkMode ? "Mode Clair" : "Mode Sombre"}</span>
      </button>

      {/* VAGUES LUMINEUSES ET EFFETS ADAPTÉS */}
      <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
        {darkMode ? (
          <>
            <div className="absolute top-[-10%] left-[-10%] w-[600px] h-[600px] bg-[#D080A0] blur-[130px] rounded-full pointer-events-none" />
            <div className="absolute bottom-[-10%] right-[-10%] w-[600px] h-[600px] bg-[#D080A0] blur-[130px] rounded-full pointer-events-none" />
          </>
        ) : (
          <div className="absolute top-[20%] left-1/2 -translate-x-1/2 w-[700px] h-[500px] bg-gradient-to-r from-[#D080A0] via-[#D080A0] to-transparent rounded-full blur-[100px]"></div>
        )}
      </div>

      <Suspense fallback={<Loader2 className="relative z-10 animate-spin text-[#D080A0]" size={32} />}>
        <RegisterContent darkMode={darkMode} />
      </Suspense>

      <style jsx global>{`
        .input-style {
          width: 100%;
          padding: 1.1rem 1.25rem 1.1rem 3.25rem;
          border-radius: 1rem;
          font-weight: 700;
          text-transform: uppercase;
          font-size: 0.75rem;
          outline: none;
          transition: all 0.3s;
        }
        .input-style:focus {
          border-color: #D080A0 !important;
          box-shadow: 0 0 15px rgba(249, 115, 22, 0.3);
        }
        html[data-theme="light"] .input-style::placeholder {
          color: #6E3D59 !important;
          opacity: 1 !important;
        }
        html[data-theme="dark"] .input-style::placeholder {
          color: #E8B4C8 !important;
          opacity: 1 !important;
        }
        .register-light .input-style::placeholder {
          color: #6E3D59 !important;
          opacity: 1 !important;
        }
      `}</style>
    </main>
  );
}
