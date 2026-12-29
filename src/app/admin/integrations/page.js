"use client";

import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { ArrowLeft, CheckCircle2, Loader2, Moon, Music2, Sun, Unplug } from 'lucide-react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useThemeMode } from '@/hooks/useThemeMode';
import { showConfirm } from '@/lib/dialogs';

const providers = [
  { id: 'youtube', label: 'YouTube', description: 'Ajouter les demandes validées à une playlist YouTube.' },
  { id: 'spotify', label: 'Spotify', description: 'Ajouter les demandes validées à une playlist Spotify.' }
];

export default function IntegrationsPage() {
  const [darkMode, setDarkMode] = useThemeMode();
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState({});
  const [playlists, setPlaylists] = useState({});
  const [selected, setSelected] = useState({});
  const [busy, setBusy] = useState('');
  const [autoConnectStarted, setAutoConnectStarted] = useState('');

  const [error, setError] = useState('');
  const router = useRouter();
  useEffect(() => onAuthStateChanged(auth, current => {
    if (!current || current.isAnonymous) return router.replace('/login?redirect=/admin/integrations');
    setUser(current);
  }), [router]);

  useEffect(() => {
    if (!user) return;
    user.getIdToken().then((token) => Promise.all(providers.map(async ({ id }) => {
      const response = await fetch(`/api/integrations/${id}/status`, { headers: { Authorization: `Bearer ${token}` } });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Statut indisponible');
      setStatus((current) => ({ ...current, [id]: data.connected }));
      setSelected((current) => ({ ...current, [id]: data.playlistId || '' }));
      if (data.connected) {
        const playlistResponse = await fetch(`/api/integrations/${id}/playlists`, { headers: { Authorization: `Bearer ${token}` } });
        const playlistData = await playlistResponse.json();
        if (!playlistResponse.ok) throw new Error(playlistData.error || 'Playlists indisponibles');
        setPlaylists((current) => ({ ...current, [id]: playlistData.playlists || [] }));
      }
    }))).catch(() => setError('Certaines connexions sont indisponibles. Réessaie dans un instant.'));
  }, [user]);

  const connect = useCallback(async (provider) => {
    if (!user) return;
    setBusy(provider);
    try {
      const token = await user.getIdToken();
      const response = await fetch(`/api/integrations/${provider}/start`, { method: 'POST', headers: { Authorization: `Bearer ${token}` } });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Connexion indisponible');
      window.open(data.url, '_self');
    } catch (error) {
      alert(error.message);
      setBusy('');
    }
  }, [user]);

  useEffect(() => {
    const provider = new URLSearchParams(window.location.search).get('provider');
    if (!user || busy || !['youtube', 'spotify'].includes(provider) || status[provider] === undefined || autoConnectStarted === provider) return;
    setAutoConnectStarted(provider);
    if (status[provider] === false) connect(provider);
  }, [user, status, autoConnectStarted, busy, connect]);

  async function change(provider, operation, body) {
    if (!user || busy) return;
    setBusy(provider);
    setError('');
    try {
      const token = await user.getIdToken();
      const response = await fetch('/api/integrations/' + provider + '/' + operation, {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || 'Modification impossible. Réessaie.');
      }
      if (operation === 'disconnect') setStatus(current => ({ ...current, [provider]: false }));
      setSelected(current => ({ ...current, [provider]: body.playlistId || '' }));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy('');
    }
  }

  function savePlaylist(provider, playlistId) {
    const playlist = playlists[provider]?.find(item => item.id === playlistId);
    if (playlist) change(provider, 'playlist', { playlistId, playlistName: playlist.name });
  }

  async function disconnect(provider) {
    if (await showConfirm('Déconnecter ' + (provider === 'youtube' ? 'YouTube' : 'Spotify') + ' ?')) change(provider, 'disconnect', {});
  }

  return (
    <main className={`min-h-screen px-6 py-10 transition-colors ${darkMode ? 'bg-[#100914] text-white' : 'bg-[#F6F1F4] text-[#301927]'}`}>
      <div className="mx-auto max-w-3xl">
        <div className="mb-10 flex items-center justify-between gap-3">
          <Link href="/admin/profil" className={`inline-flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-bold uppercase tracking-wider transition ${darkMode ? 'border-white/10 bg-white/5 hover:bg-white/10' : 'border-[#E9C5D6] bg-white hover:bg-[#FFF7FA]'}`}><ArrowLeft size={16} /> Mon compte</Link>
          <button type="button" onClick={() => setDarkMode(!darkMode)} aria-label="Changer le mode d'affichage" className={`inline-flex items-center gap-2 rounded-full border px-4 py-3 text-xs font-bold transition ${darkMode ? 'border-[#6E3D59] bg-[#211525] text-[#F0A0C0] hover:bg-[#321D30]' : 'border-[#E9C5D6] bg-white text-[#7D3155] hover:bg-[#FFF7FA]'}`}>
            {darkMode ? <Sun size={15} /> : <Moon size={15} />}
            {darkMode ? 'Mode clair' : 'Mode sombre'}
          </button>
        </div>
        <div className="mb-8 flex items-center gap-3"><Music2 className="shrink-0 text-[#D080A0]" /><div><h1 className="text-3xl font-black uppercase italic">Mes connexions musique</h1><p className={`mt-2 text-sm ${darkMode ? 'text-[#C7B8C5]' : 'text-[#6D5B68]'}`}>Connecte tes propres comptes. Les invités n’auront pas besoin de se connecter.</p></div></div>
        <div className="space-y-4">
          {error && <p role="alert" className="text-red-400">{error}</p>}
          {providers.map(({ id, label, description }) => {
            const connected = status[id];
            return <section key={id} style={{ borderColor: darkMode ? '#6E3D59' : '#E9D7E1' }} className={`rounded-3xl border p-6 shadow-xl transition-colors ${darkMode ? 'bg-[#211525]' : 'bg-white shadow-[#301927]/10'}`}>
              <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
                <div><h2 className="text-lg font-black">{label}</h2><p className={`mt-1 text-sm ${darkMode ? 'text-[#C7B8C5]' : 'text-[#6D5B68]'}`}>{description}</p></div>
                {connected ? <div className="flex flex-col items-start gap-3 text-sm font-bold text-[#A9537E]"><div className="flex items-center gap-3"><CheckCircle2 size={18} /> Connecté <button disabled={!!busy} aria-label={"Déconnecter " + label} onClick={() => disconnect(id)} className={`rounded-xl border px-3 py-2 text-xs transition ${darkMode ? 'border-white/10 text-slate-300 hover:bg-white/10' : 'border-[#E9D7E1] text-[#6D5B68] hover:bg-[#FFF7FA]'}`}><Unplug size={14} /></button></div><select disabled={!!busy} aria-label={"Playlist " + label} value={selected[id] || ''} onChange={(event) => savePlaylist(id, event.target.value)} className={`w-full rounded-xl border px-3 py-2 text-xs ${darkMode ? 'border-white/10 bg-[#100914] text-white' : 'border-[#E9D7E1] bg-white text-[#301927]'}`}><option value="">Choisir la playlist de l’événement</option>{(playlists[id] || []).map((playlist) => <option key={playlist.id} value={playlist.id}>{playlist.name}</option>)}</select></div> : <button disabled={!user || !!busy || connected === undefined} onClick={() => connect(id)} className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#D080A0] px-5 py-3 text-xs font-black uppercase text-white hover:brightness-110 disabled:opacity-50">{busy === id && <Loader2 className="animate-spin" size={15} />} Connecter {label}</button>}
              </div>
            </section>;
          })}
        </div>
        <p className={`mt-8 text-xs leading-5 ${darkMode ? 'text-[#B9AAB8]' : 'text-[#6D5B68]'}`}>PartyLens ne stocke pas tes mots de passe. La connexion passe par l’autorisation officielle de YouTube ou Spotify et peut être révoquée à tout moment.</p>
      </div>
    </main>
  );
}
