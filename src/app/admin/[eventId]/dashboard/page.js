"use client";
import { useThemeMode } from "@/hooks/useThemeMode";

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { db, auth } from '@/lib/firebase';
import { doc, onSnapshot, getDoc, collection, query, orderBy, where, deleteDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import { Music, Image as ImageIcon, ArrowLeft, Loader2, ExternalLink, Trash2, Layout, Lock, Power, Star, Sun, Moon, Mic2 } from 'lucide-react';
import Link from 'next/link';
import { Logo } from '@/components/logo';
import { showConfirm } from '@/lib/dialogs';

export default function DJDashboard() {
  const router = useRouter();
  const { eventId } = useParams();

  const [loading, setLoading] = useState(true);
  const [eventData, setEventData] = useState(null);
  const [userData, setUserData] = useState(null);
  const [requests, setRequests] = useState([]);
  const [karaokeRequests, setKaraokeRequests] = useState([]);
  const [photos, setPhotos] = useState([]);
  const [photoReports, setPhotoReports] = useState([]);
  const [addingRequest, setAddingRequest] = useState('');
  const [youtubePlaylistId, setYoutubePlaylistId] = useState('');
  const [activeTab, setActiveTab] = useState('music');
  const [darkMode, setDarkMode] = useThemeMode();

  const toggleDarkMode = () => setDarkMode((current) => !current);

  useEffect(() => {
    if (!eventId) return;

    let unsubMusic = () => {};
    let unsubKaraoke = () => {};
    let unsubPhotos = () => {};
    let unsubReports = () => {};

    let active = true;
    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      if (!user || user.isAnonymous) {
        router.push('/login'); 
        return; 
      }

      try {
        const uDoc = await getDoc(doc(db, "users", user.uid));
        if (!active || auth.currentUser?.uid !== user.uid) return;
        const uData = uDoc.data();
        setUserData(uData);

        if (uData?.role !== 'organisateur' && uData?.role !== 'dj') {
          router.push('/admin');
          return;
        }

        const eventDoc = await getDoc(doc(db, "events", eventId));
        if (!active || auth.currentUser?.uid !== user.uid) return;
        if (!eventDoc.exists()) {
          router.push('/admin');
          return;
        }
        const event = eventDoc.data();
        const isOwner = event.userId === user.uid;
        const isCollaborator = Array.isArray(event.collaborators) && event.collaborators.includes(user.uid);
        if (!isOwner && !isCollaborator) {
          router.push('/admin');
          return;
        }
        setEventData(event);
        const idToken = await user.getIdToken();
        const playlistResponse = await fetch(`/api/integrations/event-playlist?eventId=${encodeURIComponent(eventId)}&provider=youtube`, { headers: { Authorization: `Bearer ${idToken}` } });
        if (!active || auth.currentUser?.uid !== user.uid) return;
        if (playlistResponse.ok) {
          const playlistData = await playlistResponse.json();
          setYoutubePlaylistId(playlistData.playlistId || '');
        }

        if (!active || auth.currentUser?.uid !== user.uid) return;
        const qMusic = query(collection(db, "events", eventId, "musicRequests"), orderBy("createdAt", "desc"));
        unsubMusic = onSnapshot(qMusic, (snap) => setRequests(snap.docs.map(d => ({ id: d.id, ...d.data() }))));

        const qKaraoke = query(collection(db, "events", eventId, "karaokeRequests"), orderBy("createdAt", "desc"));
        unsubKaraoke = onSnapshot(qKaraoke, (snap) => setKaraokeRequests(snap.docs.map(d => ({ id: d.id, ...d.data() }))));

        const qPhotos = query(collection(db, "events", eventId, "photos"), orderBy("createdAt", "desc"));
        unsubPhotos = onSnapshot(qPhotos, (snap) => setPhotos(snap.docs.map(d => ({ id: d.id, ...d.data() }))));
        const qReports = query(collection(db, "photoReports"), where("eventId", "==", eventId));
        unsubReports = onSnapshot(qReports, (snap) => setPhotoReports(snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0))));

        setLoading(false);
      } catch (e) {
        console.error(e);
        router.push('/admin');
      }
    });

    return () => {
      active = false;
      unsubAuth();
      unsubMusic();
      unsubKaraoke();
      unsubPhotos();
      unsubReports();
    };
  }, [eventId, router]);

  const handleEndEvent = async () => {
    if (eventData?.plan === 'DEMO') return;
    if (!(await showConfirm("Voulez-vous vraiment clôturer cette soirée ? L'organisateur pourra télécharger les photos."))) return;
    try {
      await updateDoc(doc(db, "events", eventId), { status: "terminé", closedAt: serverTimestamp() });
      setEventData(prev => ({ ...prev, status: "terminé" }));
    } catch (e) { console.error(e); }
  };

  const handleDeleteRequest = async (id) => {
    if (eventData?.plan === 'DEMO') return;
    try { await deleteDoc(doc(db, "events", eventId, "musicRequests", id)); } catch (e) { console.error(e); }
  };

  const handleDeleteKaraokeRequest = async (id) => {
    if (eventData?.plan === 'DEMO') return;
    try { await deleteDoc(doc(db, "events", eventId, "karaokeRequests", id)); } catch (e) { console.error(e); }
  };

  const handleApprovePhoto = async (id) => {
    if (eventData?.plan === 'DEMO') return;
    try { await updateDoc(doc(db, "events", eventId, "photos", id), { moderationStatus: "approved", moderatedAt: serverTimestamp() }); } catch (e) { console.error(e); }
  };

  const handleDeletePhoto = async (id) => {
    if (eventData?.plan === 'DEMO') return;
    if (!(await showConfirm("Supprimer cette photo ?"))) return;
    try { await deleteDoc(doc(db, "events", eventId, "photos", id)); } catch (e) { console.error(e); }
  };

  const handleResolvePhotoReport = async (id) => {
    if (eventData?.plan === 'DEMO') return;
    try { await updateDoc(doc(db, "photoReports", id), { status: "traité", resolvedAt: serverTimestamp() }); } catch (e) { console.error(e); }
  };

  const handleAddRequest = async (request, provider) => {
    if (eventData?.plan === 'DEMO') return;
    setAddingRequest(`${request.id}-${provider}`);
    try {
      const token = await auth.currentUser?.getIdToken();
      const response = await fetch('/api/integrations/add-request', { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ eventId, requestId: request.id, provider }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Ajout impossible.');
    } catch (error) { alert(error.message); }
    setAddingRequest('');
  };

  const handleRejectRequest = async (id) => {
    if (!(await showConfirm('Refuser cette demande ? Elle sera supprimée et ne sera pas ajoutée à la playlist.'))) return;
    await handleDeleteRequest(id);
  };

  const formatTime = (firebaseDate) => {
    if (!firebaseDate) return "";
    return firebaseDate.toDate().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  };

  if (loading) return (
    <div className={`min-h-screen flex flex-col items-center justify-center transition-colors duration-300 ${darkMode ? 'bg-[#0f071e] text-slate-100' : 'bg-[#f4f4f6] text-slate-900'}`}>
      <Loader2 className="animate-spin text-[#D080A0] mb-4" size={40} />
      <p className="text-xs uppercase tracking-widest font-bold opacity-70">Chargement de la régie...</p>
    </div>
  );

  const isBronze = userData?.plan === "BRONZE";
  const isDemo = eventData?.plan === 'DEMO';
  const demoExpiry = eventData?.demoExpiresAt?.toDate?.() || (eventData?.demoExpiresAt ? new Date(eventData.demoExpiresAt) : null);
  const isDemoExpired = Boolean(isDemo && demoExpiry && demoExpiry.getTime() <= Date.now());
  const isFinished = eventData?.status === "terminé";

  return (
    <main className={`min-h-screen flex flex-col items-center px-6 py-12 font-sans relative transition-colors duration-300 ${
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

      <div className="relative z-10 w-full max-w-6xl flex flex-col items-center">
        
        {/* LOGO */}
        <Logo className="mb-8" classNameLogo="w-20 md:w-24" classNameText="text-2xl md:text-3xl mt-3" />

        {/* HEADER DE LA RÉGIE */}
        <header className={`w-full mb-10 rounded-3xl p-6 md:p-8 backdrop-blur-xl shadow-xl flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6 ${
          darkMode 
            ? 'bg-[#170c2c]/80 border border-white/10 shadow-2xl' 
            : 'bg-[#eaeaea]/80 border border-slate-300/80 shadow-slate-300/30'
        }`}>
          <div className="flex items-center gap-4">
            <Link href="/admin" aria-label="Retour à mon espace" className={`p-3 rounded-xl transition-all border ${
              darkMode ? 'bg-white/[0.04] text-slate-200 border-white/10 hover:bg-white/[0.08]' : 'bg-[#dedede] text-slate-700 border-slate-300 hover:bg-[#dedede]'
            }`}>
              <ArrowLeft size={20} />
            </Link>
            <div>
              <h1 className={`text-xl md:text-2xl font-extrabold tracking-tight flex items-center gap-2 ${darkMode ? 'text-white' : 'text-slate-900'}`}>
                RÉGIE LIVE <span className="text-[#D080A0]">/</span> {eventData?.eventName || eventData?.title}
              </h1>
              <div className="flex items-center gap-3 mt-2">
                <span className={`text-[10px] font-bold uppercase tracking-wider px-3 py-1 rounded-md border ${
                  darkMode ? 'bg-white/5 text-[#D080A0] border-white/10' : 'bg-[#dedede] text-[#D080A0] border-slate-300'
                }`}>
                  CODE DJ : {eventData?.djCode || '---'}
                </span>
                {isFinished && (
                  <span className="text-[10px] font-bold uppercase tracking-wider bg-[#D080A0] text-[#D080A0] px-3 py-1 rounded-md border border-[#D080A0]">
                    SOIRÉE CLÔTURÉE
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto">
            {/* BOUTON AVIS */}
            <Link 
              href="/avis" 
              className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all border ${
                darkMode ? 'bg-white/[0.04] text-[#D080A0] border-white/10 hover:bg-white/[0.08]' : 'bg-[#dedede] text-[#D080A0] border-slate-300 hover:bg-[#dedede]'
              }`}
            >
              <Star size={15} /> AVIS
            </Link>

            {!isFinished && !isDemo && (
              <button 
                onClick={handleEndEvent} 
                className="flex items-center justify-center gap-2 bg-[#D080A0] hover:bg-[#D080A0] text-[#D080A0] px-4 py-2.5 rounded-xl text-xs font-bold transition-all border border-[#D080A0] cursor-pointer"
              >
                <Power size={15} /> FIN DE SOIRÉE
              </button>
            )}

            {isBronze || isDemo ? (
              <button 
                onClick={() => alert("🔒 Le catalogue de cadres (Design) est réservé aux packs Silver et VIP Gold.")} 
                className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-not-allowed border opacity-60 ${
                  darkMode ? 'bg-white/[0.02] text-slate-500 border-white/5' : 'bg-[#dedede] text-slate-400 border-slate-300'
                }`}
              >
                <Lock size={15} /> DESIGN
              </button>
            ) : (
              <Link 
                href={`/admin/catalogue-cadres?eventId=${eventId}`} 
                className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all border ${
                  darkMode ? 'bg-white/[0.04] text-white border-white/10 hover:bg-white/[0.08]' : 'bg-[#dedede] text-slate-800 border-slate-300 hover:bg-[#dedede]'
                }`}
              >
                <Layout size={15} /> DESIGN
              </Link>
            )}

            {isBronze || isDemo ? (
              <button 
                onClick={() => alert("🔒 Passez au pack Silver ou VIP Gold pour débloquer le Diaporama.")} 
                className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-not-allowed border opacity-60 ${
                  darkMode ? 'bg-white/[0.02] text-slate-500 border-white/5' : 'bg-[#dedede] text-slate-400 border-slate-300'
                }`}
              >
                <Lock size={15} /> DIAPORAMA
              </button>
            ) : (
              <Link 
                href={`/admin/${eventId}/live`} 
                target="_blank" 
                className="flex items-center justify-center gap-2 bg-gradient-to-r from-[#D080A0] to-[#D080A0] hover:brightness-105 text-white px-5 py-2.5 rounded-xl text-xs font-bold transition-all shadow-lg shadow-[#D080A0]/20"
              >
                DIAPORAMA <ExternalLink size={15} />
              </Link>
            )}
          </div>
        </header>

        {isDemo && <div className={`mb-6 w-full rounded-2xl border px-5 py-4 text-sm font-semibold ${darkMode ? 'border-[#D080A0]/40 bg-[#D080A0]/10 text-pink-100' : 'border-pink-200 bg-white text-slate-700'}`}>
          {isDemoExpired
            ? "Essai terminé. Ta soirée reste consultable ici, en lecture seule. Choisis un forfait pour réactiver les fonctions invitées ou créer une autre soirée."
            : "Régie en lecture seule pendant l’essai gratuit. Les actions de gestion et le diaporama sont réservés à un forfait."}
        </div>}

        {/* CONTENU PRINCIPAL */}
        <div className="mb-6 flex w-full flex-wrap gap-2">
          {[
            ['music', `DEMANDES MUSICALES (${requests.length})`],
            ['karaoke', `DEMANDES KARAOKÉ (${karaokeRequests.length})`],
            ['photos', `GALERIE PHOTOS (${photos.filter((photo) => photo.moderationStatus !== 'blocked').length})`]
          ].map(([key, label]) => (
            <button key={key} type="button" onClick={() => setActiveTab(key)} className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-[10px] font-black uppercase tracking-wider transition-all ${activeTab === key ? 'border-[#D080A0] bg-[#D080A0] text-white shadow-lg shadow-[#D080A0]/20' : darkMode ? 'border-white/10 bg-white/[0.04] text-slate-300 hover:border-[#D080A0]' : 'border-slate-300 bg-white text-slate-700 hover:border-[#D080A0]'}`}>
              {key === 'music' ? <Music size={15} /> : key === 'karaoke' ? <Mic2 size={15} /> : <ImageIcon size={15} />} {label}
            </button>
          ))}
        </div>

        <div className={`w-full ${isDemo ? 'pointer-events-none select-none' : ''}`}>

          
          {/* SECTION DEMANDES MUSICALES */}
          {activeTab === 'music' && <div className="max-w-3xl">
            <div className={`rounded-3xl p-6 md:p-8 backdrop-blur-xl shadow-xl ${
              darkMode ? 'bg-[#170c2c]/80 border border-white/10' : 'bg-[#eaeaea]/80 border border-slate-300/80'
            }`}>
              <h2 className={`mb-6 flex items-center gap-2.5 text-base font-extrabold tracking-tight ${darkMode ? 'text-white' : 'text-slate-900'}`}>
                <Music size={18} className="text-[#D080A0]" /> DEMANDES MUSICALES ({requests.length})
                {youtubePlaylistId && <a href={`https://music.youtube.com/playlist?list=${encodeURIComponent(youtubePlaylistId)}`} target="_blank" rel="noreferrer" className="ml-auto inline-flex items-center gap-1.5 rounded-xl bg-[#D080A0] px-3 py-2 text-[9px] font-black text-white hover:brightness-110">OUVRIR YOUTUBE MUSIC <ExternalLink size={12} /></a>}
              </h2>
              
              {requests.length === 0 ? (
                <div className={`text-center py-12 rounded-2xl border ${darkMode ? 'bg-white/[0.02] border-white/5 text-slate-400' : 'bg-[#f4f4f6] border-slate-300/60 text-slate-600'}`}>
                  <p className="text-xs font-semibold">Aucune demande reçue</p>
                </div>
              ) : (
                <div className="space-y-3 max-h-[500px] overflow-y-auto pr-2">
                  {requests.map(req => (
                    <div key={req.id} className={`flex items-center justify-between p-4 border rounded-2xl transition-all ${
                      darkMode ? 'bg-white/[0.02] hover:bg-white/[0.05] border-white/5 text-slate-200' : 'bg-[#f4f4f6] hover:bg-slate-200 border-slate-300/60 text-slate-800'
                    }`}>
                      <div>
                        <p className="font-bold text-xs tracking-wider mb-1">{req.song}</p>
                        <span className={`text-[10px] font-semibold ${darkMode ? 'text-[#D080A0]' : 'text-[#D080A0]'}`}>{formatTime(req.createdAt)}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button disabled={isDemo || !youtubePlaylistId || addingRequest === `${req.id}-youtube`} onClick={() => handleAddRequest(req, 'youtube')} className="rounded-xl bg-[#D080A0] px-3 py-2 text-[9px] font-black text-white disabled:opacity-50">{addingRequest === `${req.id}-youtube` ? '...' : 'ACCEPTER'}</button>
                        <button disabled={isDemo} onClick={() => handleRejectRequest(req.id)} className="rounded-xl border border-red-400/40 px-3 py-2 text-[9px] font-black text-red-300 hover:bg-red-400/10 disabled:opacity-40">REFUSER</button>
                        <button 
                        disabled={isDemo}
                        onClick={() => handleDeleteRequest(req.id)} 
                        className={`p-2 rounded-xl transition-all border-none cursor-pointer ${
                          darkMode ? 'text-slate-400 hover:text-[#D080A0] hover:bg-[#D080A0] bg-transparent' : 'text-slate-500 hover:text-[#D080A0] hover:bg-[#D080A0] bg-transparent'
                        }`}
                        title="Supprimer la demande"
                      >
                        <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>}

          {activeTab === 'karaoke' && <div className="max-w-3xl">
            <div className={`rounded-3xl p-6 md:p-8 backdrop-blur-xl shadow-xl ${darkMode ? 'bg-[#170c2c]/80 border border-white/10' : 'bg-[#eaeaea]/80 border border-slate-300/80'}`}>
              <h2 className={`mb-6 flex items-center gap-2.5 text-base font-extrabold tracking-tight ${darkMode ? 'text-white' : 'text-slate-900'}`}><Mic2 size={18} className="text-[#D080A0]" /> DEMANDES KARAOKÉ ({karaokeRequests.length})</h2>
              {karaokeRequests.length === 0 ? <div className={`text-center py-12 rounded-2xl border ${darkMode ? 'bg-white/[0.02] border-white/5 text-slate-400' : 'bg-[#f4f4f6] border-slate-300/60 text-slate-600'}`}><p className="text-xs font-semibold">Aucune demande reçue</p></div> : <div className="space-y-3 max-h-[500px] overflow-y-auto pr-2">{karaokeRequests.map(req => <div key={req.id} className={`flex items-start justify-between gap-4 p-4 border rounded-2xl ${darkMode ? 'bg-white/[0.02] border-white/5 text-slate-200' : 'bg-[#f4f4f6] border-slate-300/60 text-slate-800'}`}><div><p className="font-bold text-xs tracking-wider">{req.title}</p><p className="mt-1 text-[11px] text-[#D080A0]">{req.artist}</p><p className="mt-2 text-[10px] opacity-70">Demandé par : {req.firstName} {req.lastName}</p>{req.note && <p className="mt-2 text-[10px] opacity-70">{req.note}</p>}<span className="mt-2 block text-[10px] opacity-60">{formatTime(req.createdAt)}</span></div><button onClick={() => handleDeleteKaraokeRequest(req.id)} className="cursor-pointer rounded-xl border-none bg-transparent p-2 text-slate-400 hover:text-[#D080A0]" title="Supprimer la demande"><Trash2 size={16} /></button></div>)}</div>}
            </div>
          </div>}

          {/* SECTION GALERIE PHOTOS */}
          {activeTab === 'photos' && <div className="max-w-5xl">
            <div className={`rounded-3xl p-6 md:p-8 backdrop-blur-xl shadow-xl ${
              darkMode ? 'bg-[#170c2c]/80 border border-white/10' : 'bg-[#eaeaea]/80 border border-slate-300/80'
            }`}>
              <h2 className={`mb-6 flex items-center gap-2.5 text-base font-extrabold tracking-tight ${darkMode ? 'text-white' : 'text-slate-900'}`}>
                <ImageIcon size={18} className="text-[#D080A0]" /> GALERIE PHOTOS ({photos.filter((photo) => photo.moderationStatus !== 'blocked').length})
              </h2>

              {isFinished ? (
                <div className={`text-center py-20 rounded-2xl border border-dashed ${darkMode ? 'bg-white/[0.02] border-white/10 text-slate-300' : 'bg-[#f4f4f6] border-slate-300 text-slate-700'}`}>
                  <Lock size={36} className="text-[#D080A0] mb-3 mx-auto" />
                  <p className="font-bold text-sm">Soirée Clôturée</p>
                  <p className="text-[11px] text-slate-400 mt-1">Accès aux photos transféré à l'organisateur.</p>
                </div>
              ) : photos.filter((photo) => photo.moderationStatus !== 'blocked').length === 0 ? (
                <div className={`text-center py-16 rounded-2xl border ${darkMode ? 'bg-white/[0.02] border-white/5 text-slate-400' : 'bg-[#f4f4f6] border-slate-300/60 text-slate-600'}`}>
                  <p className="text-xs font-semibold">Aucune photo envoyée pour le moment</p>
                </div>
              ) : (
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3 max-h-[500px] overflow-y-auto pr-2">
                  {photos.filter((photo) => photo.moderationStatus !== 'blocked').map(photo => (
                    <img 
                      key={photo.id} 
                      src={photo.url} 
                      className={`w-full h-36 object-cover rounded-2xl border transition-all shadow-sm hover:scale-[1.02] ${
                        darkMode ? 'border-white/10 hover:border-[#D080A0]' : 'border-slate-300/80 hover:border-[#D080A0]'
                      }`} 
                      alt="Photo invité" 
                    />
                  ))}
                </div>
              )}
              {photos.some((photo) => photo.moderationStatus === 'blocked') && <div className={`mt-8 rounded-2xl border p-4 ${darkMode ? 'border-[#D080A0]/30 bg-[#D080A0]/10' : 'border-[#D080A0]/40 bg-[#fff4f8]'}`}>
                <h3 className="mb-3 text-xs font-black uppercase tracking-wider text-[#D080A0]">Photos à vérifier ({photos.filter((photo) => photo.moderationStatus === 'blocked').length})</h3>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {photos.filter((photo) => photo.moderationStatus === 'blocked').map(photo => <div key={photo.id} className="flex items-center gap-3 rounded-xl border border-[#D080A0]/30 p-2"><img src={photo.url} className="h-20 w-20 rounded-lg object-cover" alt="Photo à vérifier" /><div className="flex gap-2"><button onClick={() => handleApprovePhoto(photo.id)} className="rounded-lg bg-[#D080A0] px-3 py-2 text-[10px] font-black text-white">AUTORISER</button><button onClick={() => handleDeletePhoto(photo.id)} className="rounded-lg border border-red-400/40 px-3 py-2 text-[10px] font-black text-red-400">SUPPRIMER</button></div></div>)}
                </div>
              </div>}
              {photoReports.filter((report) => report.status === 'nouveau').length > 0 && <div className={`mt-8 rounded-2xl border p-4 ${darkMode ? 'border-red-300/30 bg-red-300/10' : 'border-red-300/40 bg-red-50'}`}>
                <h3 className="mb-3 text-xs font-black uppercase tracking-wider text-red-300">Signalements à traiter ({photoReports.filter((report) => report.status === 'nouveau').length})</h3>
                <div className="space-y-3">{photoReports.filter((report) => report.status === 'nouveau').map((report) => <div key={report.id} className="flex items-center gap-3 rounded-xl border border-red-300/20 p-2"><img src={report.photoUrl} className="h-16 w-16 rounded-lg object-cover" alt="Photo signalée" /><div className="flex flex-1 items-center justify-between gap-3"><p className="text-[11px] font-bold">Contenu signalé par un invité</p><button onClick={() => handleResolvePhotoReport(report.id)} className="rounded-lg border border-red-300/40 px-3 py-2 text-[10px] font-black text-red-300">MARQUER TRAITÉ</button></div></div>)}</div>
              </div>}
            </div>
          </div>}

        </div>
      </div>
    </main>
  );
}
