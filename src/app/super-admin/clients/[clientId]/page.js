"use client";

import { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { onAuthStateChanged } from 'firebase/auth';
import { ArrowLeft, CalendarDays, Download, FileText, Loader2, Mail, MapPin, Phone, ShieldCheck } from 'lucide-react';
import { auth } from '@/lib/firebase';

const dateLabel = (value) => {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('fr-FR', { timeZone: 'Europe/Paris', dateStyle: 'long' });
};
const euro = (value, cents = false) => `${(Number(value || 0) / (cents ? 100 : 1)).toFixed(2).replace('.', ',')} €`;
const panel = 'rounded-3xl border border-white/10 bg-[#170c2c]/85 p-5 sm:p-7';

export default function SuperAdminClientPage() {
  const { clientId } = useParams();
  const router = useRouter();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [downloading, setDownloading] = useState('');

  useEffect(() => onAuthStateChanged(auth, async (user) => {
    const claims = user ? await user.getIdTokenResult() : null;
    if (!user || !(claims?.claims?.admin === true || (user.emailVerified && user.email === 'damiendenne.nicolastual@outlook.fr'))) {
      router.replace('/super-admin');
      return;
    }
    try {
      const token = await user.getIdToken();
      const response = await fetch(`/api/admin/clients/${encodeURIComponent(clientId)}`, { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Impossible de charger le client.');
      setData(result);
    } catch (loadError) { setError(loadError.message); }
    finally { setLoading(false); }
  }), [clientId, router]);

  const download = useCallback(async (key, query) => {
    if (!auth.currentUser) return;
    setDownloading(key); setError('');
    try {
      const token = await auth.currentUser.getIdToken();
      const response = await fetch(`/api/admin/clients/${encodeURIComponent(clientId)}/documents?${new URLSearchParams(query)}`, { headers: { Authorization: `Bearer ${token}` } });
      if (!response.ok) { const result = await response.json().catch(() => ({})); throw new Error(result.error || 'Téléchargement impossible.'); }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a'); link.href = url;
      link.download = response.headers.get('content-disposition')?.match(/filename="?([^";]+)"?/)?.[1] || 'document-partylens.pdf';
      document.body.appendChild(link); link.click(); link.remove(); URL.revokeObjectURL(url);
    } catch (downloadError) { setError(downloadError.message); }
    finally { setDownloading(''); }
  }, [clientId]);

  if (loading) return <main className="min-h-screen bg-[#0f071e] p-8 text-white"><div className="mx-auto flex max-w-5xl items-center gap-3"><Loader2 className="animate-spin" /> Chargement de la fiche client…</div></main>;
  if (error && !data) return <main className="min-h-screen bg-[#0f071e] p-8 text-white"><button onClick={() => router.push('/super-admin')} className="mb-6 inline-flex items-center gap-2"><ArrowLeft size={18} /> Retour à la console</button><p className="rounded-2xl border border-red-300/30 p-5">{error}</p></main>;
  const { client, events = [], rentals = [], orders = [], stripeInvoices = [] } = data || {};

  return <main className="min-h-screen bg-[#0f071e] px-4 py-8 text-white sm:px-8">
    <div className="mx-auto max-w-6xl">
      <button onClick={() => router.push('/super-admin')} className="mb-6 inline-flex items-center gap-2 rounded-xl border border-white/15 px-4 py-3 text-sm font-bold"><ArrowLeft size={18} /> Retour à la console</button>
      <header className={`${panel} border-[#D080A0]/30`}>
        <p className="text-xs font-black uppercase tracking-[0.3em] text-[#D080A0]">Console super-admin · fiche client</p>
        <h1 className="mt-3 break-all text-2xl font-black sm:text-4xl">{client?.name || client?.displayName || client?.email || 'Client'}</h1>
        <div className="mt-5 grid gap-3 text-sm text-white/75 sm:grid-cols-2 lg:grid-cols-4">
          <p className="flex items-center gap-2 break-all"><Mail size={16} className="shrink-0 text-[#D080A0]" />{client?.email || 'E-mail non renseigné'}</p>
          <p className="flex items-center gap-2"><Phone size={16} className="shrink-0 text-[#D080A0]" />{client?.phone || 'Téléphone non renseigné'}</p>
          <p className="flex items-center gap-2"><ShieldCheck size={16} className="shrink-0 text-[#D080A0]" />Forfait : {client?.plan || 'Gratuit'}{client?.photoboothRentalAccess ? ' · accès location inclus' : ''}</p>
          <p className="flex items-center gap-2"><CalendarDays size={16} className="shrink-0 text-[#D080A0]" />Inscription : {dateLabel(client?.createdAt)}</p>
        </div>
        {client?.address && <p className="mt-4 flex gap-2 text-sm text-white/65"><MapPin size={16} className="shrink-0 text-[#D080A0]" />{typeof client.address === 'string' ? client.address : [client.address.street, client.address.zip, client.address.city].filter(Boolean).join(', ')}</p>}
      </header>

      {error && <p role="alert" className="mt-5 rounded-xl border border-red-300/30 bg-red-300/10 p-4 text-sm">{error}</p>}

      <section className="mt-8">
        <h2 className="mb-4 text-xl font-black">Historique des soirées ({events.length})</h2>
        <div className="grid gap-3">{events.length ? events.map((event) => <article key={event.id} className={panel}>
          <div className="flex flex-wrap items-center justify-between gap-4"><div><h3 className="font-black">{event.eventName || 'Soirée PartyLens'}</h3><p className="mt-1 text-sm text-white/55">{event.date || dateLabel(event.createdAt)} · Code DJ : {event.djCode || '—'} · Statut : {event.status || '—'}</p></div><div className="flex flex-wrap gap-2"><a href={`/event/${event.id}`} target="_blank" rel="noreferrer" className="rounded-xl border border-[#D080A0]/50 px-4 py-3 text-xs font-black uppercase text-[#f0a0c0]">Page invité / galerie</a><a href={`/admin/${event.id}/galerie`} target="_blank" rel="noreferrer" className="rounded-xl border border-white/15 px-4 py-3 text-xs font-black uppercase">Galerie admin</a></div></div>
        </article>) : <p className={panel + ' text-sm text-white/55'}>Aucune soirée rattachée directement à ce compte.</p>}</div>
      </section>

      <section className="mt-8">
        <h2 className="mb-4 text-xl font-black">Locations photobooth ({rentals.length})</h2>
        <div className="grid gap-3">{rentals.length ? rentals.map((rental) => <article key={rental.id} className={panel}>
          <div className="flex flex-wrap items-start justify-between gap-4"><div><h3 className="font-black">Location du {dateLabel(rental.date)}</h3><p className="mt-1 text-sm text-white/55">{rental.address || 'Adresse non renseignée'} · {rental.deliveryTime || '—'} → retrait {rental.pickupTime || '—'} · {rental.status || '—'}</p><p className="mt-2 text-sm">Total : {euro(rental.rentalTotal)} · Paiement : {rental.paymentStatus || '—'} · Caution : {euro(rental.depositAmount)}</p><p className="mt-1 text-xs text-white/45">Options : {rental.projector ? 'Vidéoprojecteur' : 'Aucune option'}{Number(rental.printsQuantity) ? ` · ${rental.printsQuantity} impressions` : ''}</p></div><div className="flex flex-wrap gap-2"><button disabled={!!downloading} onClick={() => download(`${rental.id}-contract`, { type: 'contract', reservationId: rental.id })} className="inline-flex items-center gap-2 rounded-xl bg-[#D080A0] px-4 py-3 text-xs font-black uppercase disabled:opacity-50">{downloading === `${rental.id}-contract` ? <Loader2 className="animate-spin" size={15} /> : <Download size={15} />} Contrat PDF</button><button disabled={!!downloading} onClick={() => download(`${rental.id}-invoice`, { type: 'invoice', reservationId: rental.id })} className="inline-flex items-center gap-2 rounded-xl border border-[#D080A0]/50 px-4 py-3 text-xs font-black uppercase text-[#f0a0c0] disabled:opacity-50">{downloading === `${rental.id}-invoice` ? <Loader2 className="animate-spin" size={15} /> : <FileText size={15} />} Facture PDF</button></div></div>
        </article>) : <p className={panel + ' text-sm text-white/55'}>Aucune location photobooth retrouvée pour cette adresse.</p>}</div>
      </section>

      <section className="mt-8">
        <h2 className="mb-4 text-xl font-black">Achats et abonnements ({orders.length + stripeInvoices.length})</h2>
        <div className="grid gap-3">{[...orders.map((order) => ({ ...order, kind: 'order' })), ...stripeInvoices.map((invoice) => ({ ...invoice, kind: 'stripe' }))].length ? [...orders.map((order) => ({ ...order, kind: 'order' })), ...stripeInvoices.map((invoice) => ({ ...invoice, kind: 'stripe' }))].map((item) => <article key={`${item.kind}-${item.id}`} className={panel}>
          <div className="flex flex-wrap items-center justify-between gap-4"><div><h3 className="font-black">{item.kind === 'stripe' ? item.description : item.planName || item.items?.map((row) => row.name).join(', ') || item.productName || 'Achat PartyLens'}</h3><p className="mt-1 text-sm text-white/55">{dateLabel(item.createdAt)} · {item.status || 'payé'} · Référence : {item.number || item.invoiceNumber || item.id}</p></div><div className="flex items-center gap-3"><strong>{euro(item.kind === 'stripe' ? item.total : item.amountTotal, item.kind !== 'stripe')}</strong>{item.kind === 'stripe' && item.pdfUrl ? <a href={item.pdfUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-xl border border-[#D080A0]/50 px-4 py-3 text-xs font-black uppercase text-[#f0a0c0]"><Download size={15} /> Facture Stripe</a> : <button disabled={!!downloading} onClick={() => download(`${item.id}-invoice`, { type: 'invoice', orderId: item.id })} className="inline-flex items-center gap-2 rounded-xl border border-[#D080A0]/50 px-4 py-3 text-xs font-black uppercase text-[#f0a0c0] disabled:opacity-50">{downloading === `${item.id}-invoice` ? <Loader2 className="animate-spin" size={15} /> : <Download size={15} />} Facture PDF</button>}</div></div>
        </article>) : <p className={panel + ' text-sm text-white/55'}>Aucun achat ou abonnement enregistré pour ce client.</p>}</div>
      </section>
    </div>
  </main>;
}
