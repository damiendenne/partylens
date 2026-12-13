import Stripe from 'stripe';
import { adminDb } from '@/lib/firebaseAdmin';
import { isAdminUser, requireUser, unauthorized } from '@/lib/apiAuth';
import { buildRentalInvoicePdf, buildSignedRentalContractPdf, readPublicImageData } from '@/lib/photoboothDocuments.mjs';
import { jsPDF } from 'jspdf';

export const runtime = 'nodejs';

function sendPdf(pdf, filename) {
  const bytes = Buffer.from(pdf.output('arraybuffer'));
  return new Response(bytes, { headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="${filename}"`, 'Cache-Control': 'private, no-store' } });
}

export async function GET(request, { params }) {
  const adminUser = await requireUser(request);
  if (!isAdminUser(adminUser)) return unauthorized();
  try {
    const { clientId } = await params;
    const clientSnap = await adminDb.collection('users').doc(clientId).get();
    if (!clientSnap.exists) return Response.json({ error: 'Client introuvable.' }, { status: 404 });
    const client = clientSnap.data();
    const search = new URL(request.url).searchParams;
    const type = search.get('type');
    const reservationId = search.get('reservationId');
    const orderId = search.get('orderId');
    if (reservationId && ['contract', 'invoice'].includes(type)) {
      const reservationSnap = await adminDb.collection('photoboothReservations').doc(reservationId).get();
      if (!reservationSnap.exists) return Response.json({ error: 'Location introuvable.' }, { status: 404 });
      const reservation = reservationSnap.data();
      if ((reservation.userId && reservation.userId !== clientId) || String(reservation.email || '').toLowerCase() !== String(client.email || '').toLowerCase()) return unauthorized();
      const [logo, owner] = await Promise.all([readPublicImageData('logo-partylens.png'), readPublicImageData('signature-damien.png')]);
      if (type === 'contract') return sendPdf(buildSignedRentalContractPdf(reservation, logo, owner), `Contrat-PartyLens-${reservation.date}.pdf`);
      const invoice = buildRentalInvoicePdf(reservation, `PL-${reservationId.slice(0, 8).toUpperCase()}`, reservation.paidAt?.toDate?.() || new Date(reservation.paidAt || reservation.createdAt || Date.now()), logo);
      return sendPdf(invoice, `Facture-PartyLens-${reservationId.slice(0, 8).toUpperCase()}.pdf`);
    }
    if (orderId && type === 'invoice') {
      const orderSnap = await adminDb.collection('orders').doc(orderId).get();
      if (!orderSnap.exists) return Response.json({ error: 'Commande introuvable.' }, { status: 404 });
      const order = orderSnap.data();
      if ((order.userId && order.userId !== clientId) || String(order.email || '').toLowerCase() !== String(client.email || '').toLowerCase()) return unauthorized();
      const stripe = process.env.STRIPE_SECRET_KEY ? new Stripe(process.env.STRIPE_SECRET_KEY) : null;
      if (stripe && order.stripeSessionId) {
        const session = await stripe.checkout.sessions.retrieve(order.stripeSessionId, { expand: ['invoice'] }).catch(() => null);
        const hostedInvoice = session?.invoice;
        if (typeof hostedInvoice === 'object' && hostedInvoice?.invoice_pdf) return Response.redirect(hostedInvoice.invoice_pdf, 302);
      }
      const pdf = new jsPDF({ compress: true, putOnlyUsedFonts: true });
      const logo = await readPublicImageData('logo-partylens.png');
      if (logo) pdf.addImage(logo, 'PNG', 16, 10, 30, 20, 'logo');
      pdf.setTextColor('#922956'); pdf.setFont('helvetica', 'bold'); pdf.setFontSize(18); pdf.text('FACTURE PARTYLENS FRANCE', 52, 20);
      pdf.setTextColor('#271b2b'); pdf.setFontSize(11); pdf.text(`N° ${order.invoiceNumber || order.id || orderId}`, 16, 45);
      const created = order.createdAt?.toDate?.() || new Date(order.createdAt || Date.now());
      pdf.text(`Date : ${created.toLocaleDateString('fr-FR', { timeZone: 'Europe/Paris' })}`, 16, 53);
      pdf.text(`Client : ${order.customerName || client.name || client.email || 'Client PartyLens'}`, 16, 65);
      pdf.text(`E-mail : ${order.email || client.email || ''}`, 16, 73);
      pdf.setFontSize(10); pdf.text('DÉSIGNATION', 16, 93); pdf.text('MONTANT', 190, 93, { align: 'right' });
      pdf.line(16, 97, 194, 97);
      let y = 108;
      const items = Array.isArray(order.items) && order.items.length ? order.items : [{ name: order.planName || order.productName || 'Forfait PartyLens', quantity: 1, price: Number(order.amountTotal || 0) / 100 }];
      for (const item of items) {
        const label = pdf.splitTextToSize(String(item.name || 'Article PartyLens'), 125);
        pdf.text(label, 16, y);
        const amount = Number(item.price || 0) * Number(item.quantity || 1);
        pdf.text(`${amount.toFixed(2).replace('.', ',')} €`, 190, y, { align: 'right' });
        y += Math.max(8, label.length * 5) + 5;
      }
      pdf.setFont('helvetica', 'bold'); pdf.setFontSize(14); pdf.text('TOTAL TTC', 130, y + 8); pdf.text(`${(Number(order.amountTotal || 0) / 100).toFixed(2).replace('.', ',')} €`, 190, y + 8, { align: 'right' });
      pdf.setFont('helvetica', 'normal'); pdf.setFontSize(8); pdf.text('PartyLens France · Damien Denne · SIRET 10456039600012 · TVA non applicable, article 293 B du CGI', 16, 282);
      return sendPdf(pdf, `Facture-PartyLens-${order.invoiceNumber || orderId}.pdf`);
    }
    return Response.json({ error: 'Document demandé invalide.' }, { status: 400 });
  } catch (error) {
    console.error('Téléchargement document client', error.code || error.name, error.message);
    return Response.json({ error: 'Impossible de générer le document.' }, { status: 500 });
  }
}
