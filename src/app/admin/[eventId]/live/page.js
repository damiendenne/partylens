"use client";

import { useEventData } from "@/components/EventBoundary";
import { useThemeMode } from "@/hooks/useThemeMode";
import { useState, useEffect, use, useRef } from 'react';
import { db } from '@/lib/firebase';
import { collection, query, orderBy, onSnapshot } from 'firebase/firestore';
import { QRCodeSVG } from 'qrcode.react';
import { Maximize, Minimize, Camera, Sun, Moon, PartyPopper, X } from 'lucide-react';
import { Logo } from '@/components/logo';

export default function LiveWall({ params }) {
  const unwrappedParams = use(params);
  const eventId = unwrappedParams.eventId;
  const mainRef = useRef(null);

  const [photos, setPhotos] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [baseUrl, setBaseUrl] = useState("");
  const eventData = useEventData();
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [photoError, setPhotoError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [darkMode, setDarkMode] = useThemeMode();
  const [celebrationVideoOpen, setCelebrationVideoOpen] = useState(false);
  const [videoMessage, setVideoMessage] = useState("");
  const celebrationVideoRef = useRef(null);
  const enteredFullscreen = useRef(false);

  const toggleDarkMode = () => {
    const newMode = !darkMode;
    setDarkMode(newMode);
  };

  const launchCelebrationVideo = () => {
    const video = celebrationVideoRef.current;
    if (!video) return;
    setVideoMessage("");
    setCelebrationVideoOpen(true);
    if (video.error) video.load();
    // Keep playback in the click handler so mobile browsers see the gesture.
    video.play().catch(error => {
      if (error.name !== 'AbortError') setVideoMessage('La vidéo n’a pas démarré. Relance la lecture ou ouvre le fichier.');
    });
    if (!document.fullscreenElement && !document.webkitFullscreenElement) {
      const element = mainRef.current;
      const request = element.requestFullscreen || element.webkitRequestFullscreen;
      if (request) {
        enteredFullscreen.current = true;
        try { Promise.resolve(request.call(element)).catch(() => { enteredFullscreen.current = false; }); }
        catch { enteredFullscreen.current = false; }
      }
    }
  };

  const closeCelebrationVideo = () => {
    const video = celebrationVideoRef.current;
    video.pause();
    video.currentTime = 0;
    setCelebrationVideoOpen(false);
    if (enteredFullscreen.current) {
      if (document.fullscreenElement === mainRef.current) document.exitFullscreen?.().catch(() => {});
      else if (document.webkitFullscreenElement === mainRef.current) document.webkitExitFullscreen?.();
    }
    enteredFullscreen.current = false;
  };

  useEffect(() => {
    if (typeof window !== "undefined") setBaseUrl(window.location.origin);

    const q = query(collection(db, "events", eventId, "photos"), orderBy("createdAt", "desc"));
    const unsubPhotos = onSnapshot(q, (snap) => {
      setPhotoError(false);
      const newPhotos = snap.docs.map(d => ({ id: d.id, ...d.data() })).filter(photo => photo.url && photo.moderationStatus !== 'blocked');
      setPhotos(newPhotos);
      if (newPhotos.length > 0) setCurrentIndex(0);
    }, () => setPhotoError(true));

    const handleFsChange = () => setIsFullscreen(!!(document.fullscreenElement || document.webkitFullscreenElement));
    document.addEventListener('fullscreenchange', handleFsChange);
    document.addEventListener('webkitfullscreenchange', handleFsChange);

    return () => {
      unsubPhotos();
      document.removeEventListener('fullscreenchange', handleFsChange);
      document.removeEventListener('webkitfullscreenchange', handleFsChange);
    };
  }, [eventId, retry]);

  useEffect(() => {
    if (photos.length <= 1 || celebrationVideoOpen) return;
    const interval = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % photos.length);
    }, 7000);
    return () => clearInterval(interval);
  }, [photos, celebrationVideoOpen]);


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


  const prevIndex = currentIndex === 0 ? photos.length - 1 : currentIndex - 1;

  return (
    <main ref={mainRef} className={`h-screen w-screen overflow-hidden relative select-none font-sans transition-colors duration-300 ${
      darkMode ? 'bg-[#0f071e] text-slate-100' : 'bg-[#f4f4f6] text-slate-900'
    }`}>
      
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
      <div className="fixed top-3 right-3 z-50 flex items-center gap-2 sm:top-8 sm:right-8 sm:gap-3">
        <button onClick={launchCelebrationVideo} className="flex items-center gap-2 rounded-2xl border border-[#F0A0C0] bg-[#5b243f] px-4 py-3 text-xs font-black text-white shadow-lg transition hover:brightness-110" title="Lancer la vidéo de minuit">
          <PartyPopper size={16} /> VIDÉO DE MINUIT
        </button>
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
          aria-label={isFullscreen ? "Quitter le plein écran" : "Plein écran"}
          className={`p-3.5 backdrop-blur-xl rounded-2xl cursor-pointer transition-all duration-300 shadow-lg border active:scale-95 ${
            darkMode 
              ? 'bg-white/10 hover:bg-white/20 border-white/20 text-white' 
              : 'bg-[#eaeaea] hover:bg-[#dedede] border-slate-300 text-slate-700'
          }`}
        >
          {isFullscreen ? <Minimize size={20} /> : <Maximize size={20} />}
        </button>
      </div>

      <div className={celebrationVideoOpen ? "fixed inset-0 z-[100] flex h-[100dvh] w-screen items-center justify-center overflow-hidden bg-black" : "hidden"}>
        <video ref={celebrationVideoRef} src="/media/new-year-celebration.mp4" preload="none" controls playsInline
          className="h-full w-full object-contain" onPlaying={() => setVideoMessage("")}
          onError={() => setVideoMessage("Lecture indisponible sur cet appareil.")} onEnded={closeCelebrationVideo} />
        {videoMessage && <div className="absolute inset-x-4 top-1/2 -translate-y-1/2 text-center font-bold text-white">
          <p role="alert">{videoMessage}</p>
          <button className="m-2 rounded-xl bg-[#5b243f] p-3" onClick={launchCelebrationVideo}>Réessayer</button>
          <a className="underline" href="/media/new-year-celebration.mp4" target="_blank" rel="noopener noreferrer">Ouvrir la vidéo</a>
        </div>}
        <button onClick={closeCelebrationVideo} className="absolute right-6 top-6 rounded-full border border-white/30 bg-black/60 p-3 text-white hover:bg-black/90" aria-label="Fermer la vidéo"><X size={22} /></button>
      </div>

      {/* LOGO PARTYLENS EN HAUT À GAUCHE */}
      <div className="fixed top-8 left-8 z-40 hidden sm:block">
        <Logo className="drop-shadow-md" classNameLogo="w-16 md:w-20" classNameText="text-xl md:text-2xl mt-2" />
      </div>

      {/* DIAPORAMA PHOTO */}
      {photoError && <p role="alert" className="fixed top-24 inset-x-4 z-50 text-center">
        Photos indisponibles. <button className="underline" onClick={() => { setPhotoError(false); setRetry(n => n + 1); }}>Réessayer</button>
      </p>}
      {!photos.length ? <div className="relative z-10 flex h-full flex-col items-center justify-center gap-4 text-center">
        <Camera size={32} />
        <p role="status" className="font-bold">{photoError ? "Diaporama interrompu" : "En attente des premières photos…"}</p>
      </div> : <div className="relative z-10 h-full w-full flex items-center justify-center p-8">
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
      </div>}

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
