import Stripe from 'stripe';
import { adminDb } from '@/lib/firebaseAdmin';
import { isAdminUser, requireUser, unauthorized } from '@/lib/apiAuth';

export const runtime = 'nodejs';

const serializable = (value) => {
  if (value?.toDate) return value.toDate().toISOString();
  if (Array.isArray(value)) return value.map(serializable);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, serializable(item)]));
  return value;
};

export async function GET(request, { params }) {
  const adminUser = await requireUser(request);
  if (!isAdminUser(adminUser)) return unauthorized();
  try {
    const { clientId } = await params;
    const userRef = adminDb.collection('users').doc(clientId);
    const userSnap = await userRef.get();
    if (!userSnap.exists) return Response.json({ error: 'Client introuvable.' }, { status: 404 });
    const client = { id: userSnap.id, ...userSnap.data() };
    const email = String(client.email || '').trim().toLowerCase();
    const [eventsSnap, rentalsById, rentalsByEmail, ordersById, ordersByEmail] = await Promise.all([
      adminDb.collection('events').where('userId', '==', clientId).get(),
      adminDb.collection('photoboothReservations').where('userId', '==', clientId).get(),
      email ? adminDb.collection('photoboothReservations').where('email', '==', email).get() : Promise.resolve(null),
      adminDb.collection('orders').where('userId', '==', clientId).get(),
      email ? adminDb.collection('orders').where('email', '==', email).get() : Promise.resolve(null),
    ]);
    const dedupe = (first, second) => {
      const byId = new Map();
      for (const snap of [first, second]) snap?.docs.forEach((row) => byId.set(row.id, { id: row.id, ...row.data() }));
      return [...byId.values()];
    };
    let stripeInvoices = [];
    if (email && process.env.STRIPE_SECRET_KEY) {
      try {
        const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
        const customers = await stripe.customers.list({ email, limit: 10 });
        const results = await Promise.all(customers.data.filter((customer) => !customer.deleted).map((customer) => stripe.invoices.list({ customer: customer.id, limit: 50 })));
        stripeInvoices = results.flatMap((result) => result.data).map((invoice) => ({
          id: invoice.id, number: invoice.number, status: invoice.status, total: invoice.total,
          currency: invoice.currency, createdAt: new Date(invoice.created * 1000).toISOString(),
          description: invoice.lines?.data?.map((line) => line.description).filter(Boolean).join(' · ') || 'Facture Stripe',
          pdfUrl: invoice.invoice_pdf, hostedUrl: invoice.hosted_invoice_url,
        }));
      } catch (error) { console.error('Historique factures Stripe client', error.type || error.name, error.code); }
    }
    return Response.json({
      client: serializable(client),
      events: serializable(eventsSnap.docs.map((row) => ({ id: row.id, ...row.data() }))),
      rentals: serializable(dedupe(rentalsById, rentalsByEmail)),
      orders: serializable(dedupe(ordersById, ordersByEmail)),
      stripeInvoices: serializable(stripeInvoices),
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Fiche client super-admin', error.code || error.name, error.message);
    return Response.json({ error: 'Impossible de charger la fiche client.' }, { status: 500 });
  }
}
