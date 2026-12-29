"use client";
import { useThemeMode } from "@/hooks/useThemeMode";
import { useState, useEffect, useMemo } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { db, auth } from '@/lib/firebase';
import { collection, onSnapshot, doc, getDocFromServer, getDocs } from 'firebase/firestore';
import { canManageEvent } from '@/lib/access.mjs';
import { onAuthStateChanged } from 'firebase/auth';
import Link from 'next/link';
import { ArrowLeft, Download, Image as ImageIcon, Loader2, BookOpen, Play, Sun, Moon } from 'lucide-react';
import JSZip from 'jszip'; 
import { buildGuestbookPdf } from '@/lib/guestbookPdf';
import { prepareMedia } from './prepareMedia';
import { fetchGuestbookAudio } from '@/lib/guestbookAudio.mjs';

// A code entered at signup links the account without making it an event editor.
async function galleryAccess(eventId, user) {
  if (!user || user.isAnonymous) return null;
  const event = (await getDocFromServer(doc(db, 'events', eventId))).data();
  if (!event) return null;
  const manager = canManageEvent(event, user.uid);
  if (!manager) {
    const code = String(event.djCode || '').trim().toUpperCase();
    if (!/^DJ-\d{3}$/.test(code) || event.plan === 'DEMO') return null;
    const profile = (await getDocFromServer(doc(db, 'users', user.uid))).data();
    if (String(profile?.linkedDjCode || '').trim().toUpperCase() !== code) return null;
  }
  return { event, manager, uid: user.uid };
}

export default function GaleriePage() {
  const { eventId } = useParams();
  const router = useRouter();
  
  const [mediaError, setMediaError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [photos, setPhotos] = useState([]);
  const [videos, setVideos] = useState([]);
  const [access, setAccess] = useState(null);
  const eventName = access?.event.eventName;
  const isDemo = access?.event.plan === 'DEMO';
  const [isDownloadingAll, setIsDownloadingAll] = useState(false);
  const [completed, setCompleted] = useState(0);
  const [darkMode, setDarkMode] = useThemeMode();

  const toggleDarkMode = () => setDarkMode((current) => !current);

  useEffect(() => {
    if (!eventId) return;

    let version = 0;
    let cleanup = () => {};
    const unsubAuth = onAuthStateChanged(auth, async user => {
      const current = ++version;
      cleanup();
      setLoading(true);
      setAccess(null);
      setMediaError(false);
      setPhotos([]);
      setVideos([]);
      if (!user || user.isAnonymous) return router.replace('/login');
      try {
        const permissions = await galleryAccess(eventId, user);
        if (version !== current) return;
        if (!permissions) return router.replace('/admin');
        setAccess(permissions);
        const pending = new Set(['photos', 'videos']);
        const subscribe = (name, update) => onSnapshot(collection(db, 'events', eventId, name), snapshot => {
          update(snapshot.docs.map(d => ({ id: d.id, isVideo: name === 'videos', ...d.data() }))
            .filter(media => media.moderationStatus !== 'blocked'));
          pending.delete(name);
          if (!pending.size) setLoading(false);
        }, () => setMediaError(true));
        const photos = subscribe('photos', setPhotos);
        const videos = subscribe('videos', setVideos);
        cleanup = () => { photos(); videos(); };
      } catch {
        if (current === version) setMediaError(true);
      }
    });
    return () => { version++; unsubAuth(); cleanup(); };
  }, [eventId, router]);

  const mediaItems = useMemo(() => [...photos, ...videos].sort((a, b) => {
      const dateA = a.createdAt?.seconds ? a.createdAt.seconds * 1000 : 0;
      const dateB = b.createdAt?.seconds ? b.createdAt.seconds * 1000 : 0;
      return dateB - dateA;
    }), [photos, videos]);

  const checkDownload = async () => {
    if (!access || auth.currentUser?.uid !== access.uid) return null;
    const latest = await galleryAccess(eventId, auth.currentUser);
    if (!latest || latest.event.plan === 'DEMO' || auth.currentUser?.uid !== latest.uid) {
      router.replace('/admin');
      return null;
    }
    return latest;
  };

  const downloadSingleMedia = async (item, index) => {
    if (isDemo) return;
    try {
      if (!await checkDownload()) return;
      const { blob, extension } = await prepareMedia(item);
      if (auth.currentUser?.uid !== access.uid) return;
      const blobUrl = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = `partylens_${eventName || 'souvenir'}_${index + 1}.${extension}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => window.URL.revokeObjectURL(blobUrl), 60000);
    } catch (e) {
      console.error("Erreur lors du téléchargement", e);
      alert("Impossible de télécharger ce souvenir. Réessaie dans un instant.");
    }
  };

  const downloadAllMedia = async () => {
    if (isDemo || isDownloadingAll) return;
    setIsDownloadingAll(true);
    setCompleted(0);
    const request = new AbortController();
    
    try {
      const permissions = await checkDownload();
      if (!permissions) return;
      const zip = new JSZip();
      const folderName = `Souvenirs_${eventName || 'PartyLens'}`.replace(/[^\p{L}\p{N}_-]+/gu, '_').slice(0, 100);
      const imgFolder = zip.folder(folderName);

      const skipped = [];
      let added = 0;
      let next = 0;
      async function addMedia() {
        while (next < mediaItems.length && !request.signal.aborted) {
          const index = next++;
          const item = mediaItems[index];
          try {
            const { blob, extension } = await prepareMedia(item, request.signal);
            imgFolder.file(`souvenir_${index + 1}.${extension}`, blob);
            added++;
          } catch {
            skipped.push(`Souvenir ${index + 1}`);
          }
          setCompleted(count => count + 1);
        }
      }
      await Promise.all(Array.from({ length: Math.min(2, mediaItems.length) }, addMedia));

      // Only event managers export the guestbook along with the gallery.
      let guestbookMessages = [];
      if (permissions.manager) {
        try {
          guestbookMessages = (await getDocs(collection(db, 'events', eventId, 'guestbook'))).docs.map(d => d.data());
          if (guestbookMessages.length) {
            const pdf = buildGuestbookPdf(eventName, guestbookMessages);
            imgFolder.file('livre_d_or.pdf', pdf.output('arraybuffer'));
            added++;
          }
        } catch {
          skipped.push("Livre d’or");
        }
      }

      const voices = guestbookMessages.filter(message => message.audioUrl);
      for (const [index, message] of voices.entries()) {
        try {
          const { blob, extension } = await fetchGuestbookAudio(message.audioUrl, request.signal);
          imgFolder.file(`audio/livre_d_or_${index + 1}.${extension}`, blob);
          added++;
        } catch {
          skipped.push(`Message vocal ${index + 1}`);
        }
      }

      if (!added) {
        alert(skipped.length ? "Aucun souvenir récupérable. Réessaie dans un instant." : "Aucun souvenir à télécharger !");
        return;
      }
      if (skipped.length) imgFolder.file('elements_manquants.txt', skipped.join('\r\n'));

      const zipContent = await zip.generateAsync({ type: 'blob', streamFiles: true });
      if (auth.currentUser?.uid !== permissions.uid) return;

      const zipUrl = window.URL.createObjectURL(zipContent);
      const a = document.createElement('a');
      a.href = zipUrl;
      a.download = `${folderName}.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => window.URL.revokeObjectURL(zipUrl), 60000);
      if (skipped.length) alert("ZIP incomplet. Consulte le fichier elements_manquants.txt et réessaie dans un instant.");

    } catch (e) {
      request.abort();
      console.error("Erreur lors de la création du ZIP", e);
      alert("Une erreur est survenue lors de la création du fichier ZIP.");
    } finally {
      setIsDownloadingAll(false);
    }
  };

  if (mediaError) return <main className="p-8" role="alert">Impossible de charger la galerie. <button className="underline" onClick={() => location.reload()}>Réessayer</button></main>;
  if (loading) return (
    <div className={`min-h-screen flex flex-col items-center justify-center transition-colors duration-300 ${darkMode ? 'bg-[#0f071e] text-slate-100' : 'bg-[#f4f4f6] text-slate-900'}`}>
      <Loader2 className="animate-spin text-[#D080A0] mb-4" size={40} />
      <p className="text-xs uppercase tracking-widest font-bold opacity-70">Chargement des souvenirs...</p>
    </div>
  );

  return (
    <main className={`min-h-screen flex flex-col px-6 md:px-12 py-12 font-sans relative overflow-x-hidden pb-16 transition-colors duration-300 ${
      darkMode 
        ? 'bg-[#0f071e] text-slate-100 selection:bg-[#D080A0] selection:text-white' 
        : 'bg-[#f4f4f6] text-slate-900 selection:bg-[#D080A0] selection:text-white'
    }`}>
      
      {/* BOUTON SWITCH MODE CLAIR / SOMBRE (FIXÉ EN HAUT À DROITE) */}
      <button 
        onClick={toggleDarkMode}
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

      <div className="max-w-6xl mx-auto w-full relative z-10">
        
        {/* EN-TÊTE */}
        <header className="mb-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div className="flex items-center gap-4">
            <Link 
              href="/admin" aria-label="Retour à mon espace"
              className={`p-3 rounded-xl transition-all border ${
                darkMode ? 'bg-white/[0.04] text-slate-200 border-white/10 hover:bg-white/[0.08]' : 'bg-[#dedede] text-slate-700 border-slate-300 hover:bg-[#dedede]'
              }`}
            >
              <ArrowLeft size={20} />
            </Link>
            <div>
              <h1 className={`text-2xl md:text-3xl font-extrabold tracking-tight ${darkMode ? 'text-white' : 'text-slate-900'}`}>
                GALERIE <span className="text-[#D080A0]">/</span> {eventName || "ÉVÉNEMENT"}
              </h1>
              <p className={`text-[11px] font-bold uppercase tracking-wider mt-1 ${darkMode ? 'text-[#D080A0]' : 'text-[#D080A0]'}`}>
                {mediaItems.length} Média(s) capturé(s)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5 w-full md:w-auto">
            {!isDemo && access?.event.guestOptions?.guestbook !== false && <Link
              href={`/event/${eventId}/guestbook`}
              className={`flex-1 md:flex-none flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold transition-all border ${
                darkMode ? 'bg-white/[0.04] text-[#D080A0] border-white/10 hover:bg-white/[0.08]' : 'bg-[#dedede] text-[#D080A0] border-slate-300 hover:bg-[#dedede]'
              }`}
            >
              <BookOpen size={16} /> LIVRE D'OR
            </Link>}

            {!isDemo && <button
              onClick={downloadAllMedia} 
              disabled={isDownloadingAll || mediaItems.length === 0}
              className="flex-1 md:flex-none flex items-center justify-center gap-2 bg-gradient-to-r from-[#D080A0] to-[#D080A0] hover:brightness-105 active:scale-95 text-white px-5 py-2.5 rounded-xl text-xs font-bold transition-all shadow-lg shadow-[#D080A0]/20 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              {isDownloadingAll ? <Loader2 className="animate-spin" size={16} /> : <Download size={16} />} 
              {isDownloadingAll ? (completed < mediaItems.length ? `PRÉPARATION ${completed}/${mediaItems.length}` : "CRÉATION DU ZIP...") : "TOUT TÉLÉCHARGER (.ZIP)"}
            </button>}
          </div>
        </header>

        {/* CONTENEUR GLASSMORPHISM DE LA GALERIE */}
        <div className={`rounded-3xl p-6 md:p-8 backdrop-blur-xl shadow-xl ${
          darkMode ? 'bg-[#170c2c]/80 border border-white/10' : 'bg-[#eaeaea]/80 border border-slate-300/80'
        }`}>
          {mediaItems.length === 0 ? (
            <div className={`text-center py-20 rounded-2xl border ${darkMode ? 'bg-white/[0.02] border-white/5 text-slate-400' : 'bg-[#f4f4f6] border-slate-300/60 text-slate-600'}`}>
              <ImageIcon size={48} className="mx-auto mb-3 text-[#D080A0] opacity-80" />
              <p className="text-sm font-bold tracking-wider">Aucun souvenir pour l'instant</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4">
              {mediaItems.map((item, index) => (
                <div key={item.id} className={`relative group rounded-2xl overflow-hidden border aspect-square shadow-sm transition-transform duration-300 hover:scale-[1.02] ${
                  darkMode ? 'bg-black/40 border-white/10' : 'bg-white border-slate-300/80'
                }`}>
                  
                  {item.isVideo ? (
                    <div className="w-full h-full relative">
                      <video 
                        src={item.url} 
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                        muted
                        playsInline
                        autoPlay
                        loop
                      />
                      <div className="absolute bottom-3 right-3 bg-black/60 p-2 rounded-full backdrop-blur-md border border-white/20 shadow-md">
                        <Play size={12} className="text-[#D080A0] fill-[#F0A0C0]" />
                      </div>
                    </div>
                  ) : (
                    <img 
                      src={item.url} 
                      alt="Souvenir" 
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                    />
                  )}

                  {/* OVERLAY TÉLÉCHARGEMENT */}
                  {!isDemo && <div className="absolute right-2 bottom-2 [@media(hover:hover)]:opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                    <button 
                      onClick={() => downloadSingleMedia(item, index)}
                      className="p-3 bg-gradient-to-r from-[#D080A0] to-[#D080A0] rounded-xl text-white cursor-pointer shadow-lg hover:scale-110 active:scale-95 transition-all"
                      title="Télécharger ce souvenir"
                    >
                      <Download size={16} />
                    </button>
                  </div>}
                </div>
              ))}
            </div>
          )}
        </div>

      </div>

      {/* FOOTER */}
      <footer className="mt-12 relative z-10 w-full text-center max-w-6xl mx-auto">
        <div className={`h-[1px] w-full mb-6 ${darkMode ? 'bg-white/10' : 'bg-slate-300'}`}></div>
        <p className={`text-[10px] uppercase font-bold tracking-[0.4em] ${darkMode ? 'text-slate-500' : 'text-slate-600'}`}>
          Powered by PartyLens
        </p>
      </footer>
    </main>
  );
}
