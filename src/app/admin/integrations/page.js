"use client";

import { useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { ArrowLeft, CheckCircle2, Loader2, Music2, Unplug } from 'lucide-react';
import Link from 'next/link';

const providers = [
  { id: 'youtube', label: 'YouTube', description: 'Ajouter les demandes validées à une playlist YouTube.' },
  { id: 'spotify', label: 'Spotify', description: 'Ajouter les demandes validées à une playlist Spotify.' }
];

export default function IntegrationsPage() {
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState({});
  const [playlists, setPlaylists] = useState({});
  const [selected, setSelected] = useState({});
  const [busy, setBusy] = useState('');

  useEffect(() => onAuthStateChanged(auth, setUser), []);

  useEffect(() => {
    if (!user) return;
    user.getIdToken().then((token) => Promise.all(providers.map(async ({ id }) => {
      const response = await fetch(`/api/integrations/${id}/status`, { headers: { Authorization: `Bearer ${token}` } });
      const data = await response.json();
      setStatus((current) => ({ ...current, [id]: data.connected }));
      setSelected((current) => ({ ...current, [id]: data.playlistId || '' }));
      if (data.connected) {
        const playlistResponse = await fetch(`/api/integrations/${id}/playlists`, { headers: { Authorization: `Bearer ${token}` } });
        const playlistData = await playlistResponse.json();
        if (playlistResponse.ok) setPlaylists((current) => ({ ...current, [id]: playlistData.playlists || [] }));
      }
    })));
  }, [user]);

  const connect = async (provider) => {
    if (!user) return;
    setBusy(provider);
    try {
      const token = await user.getIdToken();
      const response = await fetch(`/api/integrations/${provider}/start`, { method: 'POST', headers: { Authorization: `Bearer ${token}` } });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Connexion indisponible');
      window.location.href = data.url;
    } catch (error) {
      alert(error.message);
      setBusy('');
    }
  };

  const savePlaylist = async (provider, playlistId) => {
    const playlist = (playlists[provider] || []).find((item) => item.id === playlistId);
    const token = await user.getIdToken();
    await fetch(`/api/integrations/${provider}/playlist`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ playlistId, playlistName: playlist?.name }) });
    setSelected((current) => ({ ...current, [provider]: playlistId }));
  };

  const disconnect = async (provider) => {
    if (!user || !confirm(`Déconnecter ${provider === 'youtube' ? 'YouTube' : 'Spotify'} ?`)) return;
    setBusy(provider);
    const token = await user.getIdToken();
    await fetch(`/api/integrations/${provider}/disconnect`, { method: 'POST', headers: { Authorization: `Bearer ${token}` } });
    setStatus((current) => ({ ...current, [provider]: false }));
    setBusy('');
  };

  return (
    <main className="min-h-screen bg-[#100914] px-6 py-10 text-white">
      <div className="mx-auto max-w-3xl">
        <Link href="/admin/profil" className="mb-10 inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-xs font-bold uppercase tracking-wider hover:bg-white/10"><ArrowLeft size={16} /> Mon compte</Link>
        <div className="mb-8 flex items-center gap-3"><Music2 className="text-[#D080A0]" /><div><h1 className="text-3xl font-black uppercase italic">Mes connexions musique</h1><p className="mt-2 text-sm text-slate-400">Connecte tes propres comptes. Les invités n’auront pas besoin de se connecter.</p></div></div>
        <div className="space-y-4">
          {providers.map(({ id, label, description }) => {
            const connected = status[id];
            return <section key={id} className="rounded-3xl border border-white/10 bg-[#211525] p-6 shadow-xl">
              <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
                <div><h2 className="text-lg font-black">{label}</h2><p className="mt-1 text-sm text-slate-400">{description}</p></div>
                {connected ? <div className="flex flex-col items-start gap-3 text-sm font-bold text-[#F0A0C0]"><div className="flex items-center gap-3"><CheckCircle2 size={18} /> Connecté <button onClick={() => disconnect(id)} className="rounded-xl border border-white/10 px-3 py-2 text-xs text-slate-300 hover:bg-white/10"><Unplug size={14} /></button></div><select value={selected[id] || ''} onChange={(event) => savePlaylist(id, event.target.value)} className="w-full rounded-xl border border-white/10 bg-[#100914] px-3 py-2 text-xs text-white"><option value="">Choisir la playlist de l’événement</option>{(playlists[id] || []).map((playlist) => <option key={playlist.id} value={playlist.id}>{playlist.name}</option>)}</select></div> : <button disabled={busy === id} onClick={() => connect(id)} className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#D080A0] px-5 py-3 text-xs font-black uppercase text-white hover:brightness-110 disabled:opacity-50">{busy === id && <Loader2 className="animate-spin" size={15} />} Connecter {label}</button>}
              </div>
            </section>;
          })}
        </div>
        <p className="mt-8 text-xs leading-5 text-slate-500">PartyLens ne stocke pas tes mots de passe. La connexion passe par l’autorisation officielle de YouTube ou Spotify et peut être révoquée à tout moment.</p>
      </div>
    </main>
  );
}
