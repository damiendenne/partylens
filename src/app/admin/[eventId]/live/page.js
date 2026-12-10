"use client";

import { useState, useEffect, use, useRef } from 'react';
import { db } from '@/lib/firebase';
import { collection, query, orderBy, onSnapshot, doc } from 'firebase/firestore';
import { QRCodeSVG } from 'qrcode.react';
import { Maximize, Minimize, Camera, Sun, Moon } from 'lucide-react';
import { Logo } from '@/components/logo';

export default function LiveWall({ params }) {
  const unwrappedParams = use(params);
  const eventId = unwrappedParams.eventId;
  const mainRef = useRef(null);

  const [photos, setPhotos] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [baseUrl, setBaseUrl] = useState("");
  const [eventData, setEventData] = useState(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [darkMode, setDarkMode] = useState(true);
  const [newYearPhase, setNewYearPhase] = useState(null);
  const [countdownSeconds, setCountdownSeconds] = useState(10);
  const [audioUnlocked, setAudioUnlocked] = useState(false);
  const audioContextRef = useRef(null);
  const lastBeepRef = useRef(null);
  const celebrationPlayedRef = useRef(false);

  const unlockAudio = () => {
    if (typeof window === 'undefined') return;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    if (!audioContextRef.current) audioContextRef.current = new AudioContextClass();
    audioContextRef.current.resume();
    setAudioUnlocked(true);
  };

  const playTone = (frequency, duration = 0.18, delay = 0, type = 'sine', volume = 0.08) => {
    const context = audioContextRef.current;
    if (!context || context.state === 'suspended') return;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, context.currentTime + delay);
    gain.gain.exponentialRampToValueAtTime(volume, context.currentTime + delay + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + delay + duration);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(context.currentTime + delay);
    oscillator.stop(context.currentTime + delay + duration + 0.03);
  };

  const playDrum = (strong = false, delay = 0) => {
    const context = audioContextRef.current;
    if (!context || context.state === 'suspended') return;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(strong ? 150 : 115, context.currentTime + delay);
    oscillator.frequency.exponentialRampToValueAtTime(42, context.currentTime + delay + 0.22);
    gain.gain.setValueAtTime(0.0001, context.currentTime + delay);
    gain.gain.exponentialRampToValueAtTime(strong ? 0.7 : 0.48, context.currentTime + delay + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + delay + 0.28);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(context.currentTime + delay);
    oscillator.stop(context.currentTime + delay + 0.3);
  };

  const playCelebrationSound = () => {
    [0, 0.18, 0.36, 0.54, 0.72].forEach((delay, index) => playDrum(index === 4, delay));
    [523, 659, 784, 1047, 1319].forEach((frequency, index) => playTone(frequency, 0.55, index * 0.11, 'triangle', 0.12));
    playTone(1047, 1.1, 0.6, 'sawtooth', 0.05);
  };

  useEffect(() => {
    const isPreview = new URLSearchParams(window.location.search).get('newyearTest') === '1';
    if (isPreview) {
      setNewYearPhase('countdown');
      setCountdownSeconds(10);
      let previewSeconds = 10;
      const previewTimer = setInterval(() => {
        previewSeconds -= 1;
        if (previewSeconds > 0) setCountdownSeconds(previewSeconds);
        else {
          clearInterval(previewTimer);
          setNewYearPhase('celebration');
          playCelebrationSound();
        }
      }, 1000);
      return () => clearInterval(previewTimer);
    }
    const target = new Date('2027-01-01T00:00:00+01:00').getTime();
    const updateCountdown = () => {
      const remaining = target - Date.now();
      if (remaining <= 0 && remaining > -60_000) {
        setNewYearPhase('celebration');
        if (!celebrationPlayedRef.current) {
          celebrationPlayedRef.current = true;
          playCelebrationSound();
        }
        return;
      }
      if (remaining > 0 && remaining <= 10_000) {
        const seconds = Math.ceil(remaining / 1000);
        setNewYearPhase('countdown');
        setCountdownSeconds(seconds);
        if (lastBeepRef.current !== seconds) {
          lastBeepRef.current = seconds;
          playDrum(seconds === 1);
          if (seconds <= 3) playTone(seconds === 1 ? 880 : 660, 0.18, 0.04, 'square', 0.08);
        }
      }
    };
    updateCountdown();
    const timer = setInterval(updateCountdown, 100);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const unlock = () => unlockAudio();
    window.addEventListener('pointerdown', unlock, { once: true });
    return () => window.removeEventListener('pointerdown', unlock);
  }, []);

  // Gestion du mode jour/nuit avec localStorage
  useEffect(() => {
    const savedMode = localStorage.getItem('partylens_dark_mode');
    if (savedMode !== null) {
      setDarkMode(JSON.parse(savedMode));
    }
  }, []);

  const toggleDarkMode = () => {
    const newMode = !darkMode;
    setDarkMode(newMode);
    localStorage.setItem('partylens_dark_mode', JSON.stringify(newMode));
  };

  useEffect(() => {
    if (typeof window !== "undefined") setBaseUrl(window.location.origin);

    const unsubEvent = onSnapshot(doc(db, "events", eventId), (snap) => {
      if (snap.exists()) setEventData(snap.data());
    });

    const q = query(collection(db, "events", eventId, "photos"), orderBy("createdAt", "desc"));
    const unsubPhotos = onSnapshot(q, (snap) => {
      const newPhotos = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      setPhotos(newPhotos);
      if (newPhotos.length > 0) setCurrentIndex(0);
    });

    const handleFsChange = () => setIsFullscreen(!!(document.fullscreenElement || document.webkitFullscreenElement));
    document.addEventListener('fullscreenchange', handleFsChange);
    document.addEventListener('webkitfullscreenchange', handleFsChange);

    return () => {
      unsubEvent();
      unsubPhotos();
      document.removeEventListener('fullscreenchange', handleFsChange);
      document.removeEventListener('webkitfullscreenchange', handleFsChange);
    };
  }, [eventId]);

  useEffect(() => {
    if (photos.length <= 1) return;
    const interval = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % photos.length);
    }, 7000);
    return () => clearInterval(interval);
  }, [photos]);

  // Gestion des contrôles (boutons plein écran et mode)
  useEffect(() => {
    const timer = setTimeout(() => setShowControls(false), 3000);
    const handleMouseMove = () => {
      setShowControls(true);
      clearTimeout(timer);
      setTimeout(() => setShowControls(false), 3000);
    };
    window.addEventListener('mousemove', handleMouseMove);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      clearTimeout(timer);
    };
  }, []);

  const toggleFullscreen = async () => {
    const element = mainRef.current;
    const fullscreenElement = document.fullscreenElement || document.webkitFullscreenElement;

    try {
      if (!fullscreenElement) {
        if (!element) return;
        if (element.requestFullscreen) await element.requestFullscreen();
        else if (element.webkitRequestFullscreen) element.webkitRequestFullscreen();
        else alert('Le plein écran n’est pas disponible dans ce navigateur.');
      } else if (document.exitFullscreen) {
        await document.exitFullscreen();
      } else if (document.webkitExitFullscreen) {
        document.webkitExitFullscreen();
      }
    } catch (error) {
      console.error('Erreur plein écran :', error);
      alert('Le plein écran a été refusé par le navigateur. Cliquez à nouveau sur le bouton.');
    }
  };

  // ÉCRAN D'ATTENTE DE PHOTOS
  if (photos.length === 0) return (
    <div className={`min-h-screen flex flex-col items-center justify-center relative overflow-hidden font-sans transition-colors duration-300 ${
      darkMode ? 'bg-[#0f071e] text-slate-100' : 'bg-[#f4f4f6] text-slate-900'
    }`}>
      <NewYearOverlay phase={newYearPhase} seconds={countdownSeconds} audioUnlocked={audioUnlocked} onUnlock={unlockAudio} />
      {/* BACKGROUND EFFECTS */}
      <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
        {darkMode ? (
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[500px] bg-gradient-to-b from-[#D080A0] via-[#D080A0] to-transparent rounded-full blur-[140px]"></div>
        ) : (
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[500px] bg-gradient-to-b from-[#D080A0] via-[#D080A0] to-transparent rounded-full blur-[120px]"></div>
        )}
      </div>

      <div className="relative z-10 flex flex-col items-center gap-6">
        <Logo className="drop-shadow-md" classNameLogo="w-20 md:w-24" classNameText="text-2xl md:text-3xl mt-3" />
        <div className={`w-16 h-16 rounded-2xl backdrop-blur-md flex items-center justify-center animate-bounce border ${
          darkMode ? 'bg-white/10 border-white/20 text-[#D080A0]' : 'bg-[#eaeaea] border-slate-300 text-[#D080A0]'
        }`}>
          <Camera size={32} />
        </div>
        <p className={`font-bold uppercase tracking-widest text-sm ${darkMode ? 'text-[#D080A0]' : 'text-[#D080A0]'} animate-pulse`}>
          En attente des premières photos...
        </p>
      </div>
    </div>
  );

  const prevIndex = currentIndex === 0 ? photos.length - 1 : currentIndex - 1;

  return (
    <main ref={mainRef} className={`h-screen w-screen overflow-hidden relative select-none font-sans transition-colors duration-300 ${
      darkMode ? 'bg-[#0f071e] text-slate-100' : 'bg-[#f4f4f6] text-slate-900'
    }`}>
      <NewYearOverlay phase={newYearPhase} seconds={countdownSeconds} audioUnlocked={audioUnlocked} onUnlock={unlockAudio} />
      
      {/* BACKGROUND EFFECTS / HABILLAGE */}
      <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
        {eventData?.frameUrl ? (
          <img
            src={eventData.frameUrl}
            className="w-full h-full object-cover animate-vibe opacity-40"
            alt="Habillage Design"
          />
        ) : (
          darkMode ? (
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[1200px] h-[600px] bg-gradient-to-b from-[#D080A0] via-[#D080A0] to-transparent rounded-full blur-[140px]"></div>
          ) : (
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[1200px] h-[600px] bg-gradient-to-b from-[#D080A0] via-[#D080A0] to-transparent rounded-full blur-[120px]"></div>
          )
        )}
      </div>

      {/* BOUTONS DE CONTRÔLE (MODE ET PLEIN ÉCRAN) EN HAUT À DROITE */}
      <div className={`fixed top-8 right-8 z-50 flex items-center gap-3 transition-opacity duration-500 ${showControls ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}>
        <button 
          onClick={toggleDarkMode}
          className={`flex items-center gap-2 px-4 py-3 rounded-2xl text-xs font-bold transition-all shadow-lg border backdrop-blur-xl ${
            darkMode 
              ? 'bg-white/10 text-[#D080A0] border-white/20 hover:bg-white/20' 
              : 'bg-[#eaeaea] text-slate-700 border-slate-300 hover:bg-[#dedede]'
          }`}
          aria-label="Changer le mode d'affichage"
        >
          {darkMode ? <Sun size={16} /> : <Moon size={16} />}
        </button>

        <button
          onClick={toggleFullscreen}
          className={`p-3.5 backdrop-blur-xl rounded-2xl cursor-pointer transition-all duration-300 shadow-lg border active:scale-95 ${
            darkMode 
              ? 'bg-white/10 hover:bg-white/20 border-white/20 text-white' 
              : 'bg-[#eaeaea] hover:bg-[#dedede] border-slate-300 text-slate-700'
          }`}
        >
          {isFullscreen ? <Minimize size={20} /> : <Maximize size={20} />}
        </button>
      </div>

      {/* LOGO PARTYLENS EN HAUT À GAUCHE */}
      <div className="fixed top-8 left-8 z-40">
        <Logo className="drop-shadow-md" classNameLogo="w-16 md:w-20" classNameText="text-xl md:text-2xl mt-2" />
      </div>

      {/* DIAPORAMA PHOTO */}
      <div className="relative z-10 h-full w-full flex items-center justify-center p-8">
        <div className={`relative w-full h-full max-w-[85vw] max-h-[80vh] flex items-center justify-center overflow-hidden rounded-3xl shadow-2xl backdrop-blur-md border ${
          darkMode ? 'bg-black/30 border-white/10' : 'bg-white/60 border-slate-300/80'
        }`}>
          {photos.length > 1 && (
            <img
              key={`prev-${photos[prevIndex]?.id}`}
              src={photos[prevIndex]?.url}
              className="absolute w-full h-full object-contain animate-fade-out"
              alt=""
            />
          )}
          <img
            key={`curr-${photos[currentIndex]?.id}`}
            src={photos[currentIndex]?.url}
            className="absolute w-full h-full object-contain animate-fade-in-zoom"
            alt="Live"
          />
        </div>
      </div>

      {/* QR CODE FIXE */}
      <div className={`fixed bottom-8 right-8 z-40 backdrop-blur-2xl p-4.5 rounded-[32px] flex flex-col items-center gap-3 shadow-xl border ${
        darkMode ? 'bg-[#170c2c]/80 border-white/20' : 'bg-[#eaeaea]/90 border-slate-300/80'
      }`}>
        <div className="bg-white p-2.5 rounded-2xl shadow-md">
          {baseUrl && <QRCodeSVG value={`${baseUrl}/event/${eventId}`} size={95} />}
        </div>
        <p className={`text-[10px] font-bold uppercase tracking-wider ${darkMode ? 'text-[#D080A0]' : 'text-[#D080A0]'}`}>
          Scannez & Participez
        </p>
      </div>

      <style jsx global>{`
        @keyframes fade-in-zoom { 
          0% { opacity: 0; transform: scale(1.08); } 
          100% { opacity: 1; transform: scale(1); } 
        }
        @keyframes fade-out { 
          0% { opacity: 1; } 
          100% { opacity: 0; } 
        }
        @keyframes vibe { 
          0% { transform: scale(1); } 
          100% { transform: scale(1.05); } 
        }
        .animate-fade-in-zoom { animation: fade-in-zoom 1.5s ease-out forwards; }
        .animate-fade-out { animation: fade-out 1.5s ease-in forwards; }
        .animate-vibe { animation: vibe 15s infinite alternate ease-in-out; }
      `}</style>
    </main>
  );
}

function NewYearOverlay({ phase, seconds, audioUnlocked, onUnlock }) {
  if (!phase) return null;
  const confetti = Array.from({ length: 70 }, (_, index) => index);
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center overflow-hidden bg-[#100914]/[.97] text-white">
      {phase === 'countdown' ? (
        <div className="relative z-10 text-center">
          <p className="mb-5 text-xl font-black uppercase tracking-[.35em] text-[#F0A0C0]">Préparez-vous</p>
          <div className="text-[clamp(10rem,35vw,24rem)] font-black leading-none tabular-nums text-[#F0A0C0] drop-shadow-[0_0_35px_rgba(240,160,192,.65)]">{seconds}</div>
          {!audioUnlocked && <button onClick={onUnlock} className="mt-8 rounded-full border border-[#F0A0C0] px-6 py-3 text-xs font-black uppercase tracking-wider text-[#F0A0C0]">Activer le son</button>}
        </div>
      ) : (
        <>
          <div className="pointer-events-none absolute inset-0">
            {confetti.map((item) => <span key={item} className="new-year-confetti" style={{ left: `${(item * 37) % 100}%`, animationDelay: `${(item % 12) * 0.08}s`, backgroundColor: ['#F0A0C0', '#D080A0', '#F6D6B8', '#FFFFFF'][item % 4] }} />)}
            {[0, 1, 2, 3, 4].map((item) => <span key={`firework-${item}`} className="new-year-firework" style={{ left: `${18 + item * 17}%`, top: `${18 + (item % 2) * 18}%`, animationDelay: `${item * 0.35}s` }} />)}
          </div>
          <div className="relative z-10 px-6 text-center animate-new-year-pop">
            <p className="mb-4 text-2xl font-black uppercase tracking-[.3em] text-[#F6D6B8]">Minuit est arrivé</p>
            <h1 className="text-[clamp(4rem,13vw,12rem)] font-black uppercase leading-[.85] text-[#F0A0C0] drop-shadow-[0_0_40px_rgba(240,160,192,.8)]">Bonne année</h1>
            <p className="mt-6 text-[clamp(3rem,9vw,8rem)] font-black text-white">2027</p>
          </div>
        </>
      )}
      <style jsx>{`
        .new-year-confetti { position:absolute; top:-8%; width:12px; height:26px; border-radius:3px; animation: new-year-fall 3.8s linear infinite; transform:rotate(25deg); }
        .new-year-firework { position:absolute; width:8px; height:8px; border-radius:999px; background:#F6D6B8; box-shadow:0 0 18px 8px rgba(246,214,184,.8); animation:new-year-firework 1.8s ease-out infinite; }
        .new-year-firework::before { content:""; position:absolute; inset:-45px; background:radial-gradient(circle, #F0A0C0 0 3px, transparent 4px), radial-gradient(circle, #F6D6B8 0 3px, transparent 4px); background-size:24px 24px, 30px 30px; background-position:0 0, 12px 12px; border-radius:50%; }
        @keyframes new-year-fall { to { top:110%; transform:translateX(80px) rotate(680deg); } }
        @keyframes new-year-firework { 0%,100% { opacity:0; transform:scale(.2); } 25% { opacity:1; transform:scale(1); } 70% { opacity:1; transform:scale(1.7); } }
        @keyframes new-year-pop { 0% { opacity:0; transform:scale(.7); } 70% { transform:scale(1.05); } 100% { opacity:1; transform:scale(1); } }
        .animate-new-year-pop { animation:new-year-pop .8s cubic-bezier(.2,.8,.2,1) both; }
      `}</style>
    </div>
  );
}
