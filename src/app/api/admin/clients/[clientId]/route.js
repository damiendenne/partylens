import Stripe from 'stripe';
import { admin, adminDb } from '@/lib/firebaseAdmin';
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
    const linkedDjCode = String(client.linkedDjCode || '').trim().toUpperCase();
    const [eventsSnap, collaboratorEventsSnap, linkedCodeEventsSnap, rentalsById, rentalsByEmail, ordersById, ordersByEmail] = await Promise.all([
      adminDb.collection('events').where('userId', '==', clientId).get(),
      adminDb.collection('events').where('collaborators', 'array-contains', clientId).get(),
      linkedDjCode ? adminDb.collection('events').where('djCode', '==', linkedDjCode).get() : Promise.resolve(null),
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
    const clientEvents = new Map();
    eventsSnap.docs.forEach((row) => clientEvents.set(row.id, { id: row.id, ...row.data(), accessRole: 'organisateur' }));
    for (const row of [...collaboratorEventsSnap.docs, ...(linkedCodeEventsSnap?.docs || [])]) {
      if (!clientEvents.has(row.id)) clientEvents.set(row.id, { id: row.id, ...row.data(), accessRole: 'code DJ' });
    }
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
      events: serializable([...clientEvents.values()]),
      rentals: serializable(dedupe(rentalsById, rentalsByEmail)),
      orders: serializable(dedupe(ordersById, ordersByEmail)),
      stripeInvoices: serializable(stripeInvoices),
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Fiche client super-admin', error.code || error.name, error.message);
    return Response.json({ error: 'Impossible de charger la fiche client.' }, { status: 500 });
  }
}

export async function PATCH(request, { params }) {
  const adminUser = await requireUser(request);
  if (!isAdminUser(adminUser)) return unauthorized();

  try {
    const { clientId } = await params;
    const body = await request.json();
    const plan = String(body.plan || '').trim().toUpperCase();
    const allowedPlans = new Set(['DEMO', 'UNIQUE', 'PRO', 'VIP GOLD']);
    if (!allowedPlans.has(plan)) return Response.json({ error: 'Choisis un forfait PartyLens valide.' }, { status: 400 });

    const name = String(body.name || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const phone = String(body.phone || '').trim();
    const address = {
      street: String(body.address?.street || '').trim(),
      zip: String(body.address?.zip || '').trim(),
      city: String(body.address?.city || '').trim(),
    };
    if (!name || name.length > 120) return Response.json({ error: 'Le nom doit contenir entre 1 et 120 caractères.' }, { status: 400 });
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return Response.json({ error: 'Adresse e-mail invalide.' }, { status: 400 });
    if (phone.length > 40 || address.street.length > 200 || address.zip.length > 20 || address.city.length > 100) {
      return Response.json({ error: 'Une information dépasse la longueur autorisée.' }, { status: 400 });
    }

    const userRef = adminDb.collection('users').doc(clientId);
    const userSnap = await userRef.get();
    if (!userSnap.exists) return Response.json({ error: 'Client introuvable.' }, { status: 404 });
    const existingEvents = await adminDb.collection('events').where('userId', '==', clientId).get();

    const authRecord = await admin.auth().getUser(clientId);
    const authChanges = {};
    if (authRecord.email !== email) {
      try {
        const emailOwner = await admin.auth().getUserByEmail(email);
        if (emailOwner.uid !== clientId) return Response.json({ error: 'Cette adresse e-mail est déjà utilisée par un autre compte.' }, { status: 409 });
      } catch (error) {
        if (error.code !== 'auth/user-not-found') throw error;
      }
      authChanges.email = email;
      authChanges.emailVerified = false;
    }
    if (authRecord.displayName !== name) authChanges.displayName = name;

    const now = new Date();
    const trialEndsAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    const userUpdates = {
      name,
      displayName: name,
      email,
      phone,
      address,
      plan,
      manualPlanOverride: plan !== 'DEMO',
      planChangedAt: admin.firestore.FieldValue.serverTimestamp(),
      planChangedBy: adminUser.uid,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      ...(plan === 'DEMO'
        ? { demoExpiresAt: trialEndsAt, demoEventId: existingEvents.docs[0]?.id || admin.firestore.FieldValue.delete() }
        : { demoExpiresAt: admin.firestore.FieldValue.delete(), demoEventId: admin.firestore.FieldValue.delete() }),
    };

    const eventUpdates = existingEvents.docs.map((eventDoc) => {
      const event = eventDoc.data();
      return {
        ref: eventDoc.ref,
        data: {
          plan,
          ...(plan === 'DEMO'
            ? {
                demoExpiresAt: trialEndsAt,
                demoPhotoCount: event.plan === 'DEMO' ? (event.demoPhotoCount || 0) : 0,
              }
            : {
                demoExpiresAt: admin.firestore.FieldValue.delete(),
                demoPhotoCount: admin.firestore.FieldValue.delete(),
              }),
        },
      };
    });

    if (Object.keys(authChanges).length) await admin.auth().updateUser(clientId, authChanges);
    try {
      for (let offset = 0; offset < eventUpdates.length || offset === 0; offset += 450) {
        const batch = adminDb.batch();
        if (offset === 0) batch.set(userRef, userUpdates, { merge: true });
        eventUpdates.slice(offset, offset + 450).forEach(({ ref, data }) => batch.update(ref, data));
        await batch.commit();
        if (!eventUpdates.length) break;
      }
    } catch (error) {
      if (Object.keys(authChanges).length) {
        try {
          await admin.auth().updateUser(clientId, {
            email: authRecord.email,
            emailVerified: authRecord.emailVerified,
            displayName: authRecord.displayName || undefined,
          });
        } catch (rollbackError) {
          console.error('Rollback identité client impossible', rollbackError.code || rollbackError.name);
        }
      }
      throw error;
    }

    const updated = await userRef.get();
    return Response.json({ client: serializable({ id: updated.id, ...updated.data() }), updatedEvents: eventUpdates.length }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Modification client super-admin', error.code || error.name, error.message);
    if (error.code === 'auth/user-not-found') return Response.json({ error: 'Compte de connexion introuvable; aucune modification enregistrée.' }, { status: 404 });
    if (error.code === 'auth/invalid-email') return Response.json({ error: 'Adresse e-mail invalide.' }, { status: 400 });
    if (error.code === 'auth/email-already-exists') return Response.json({ error: 'Cette adresse e-mail est déjà utilisée.' }, { status: 409 });
    return Response.json({ error: 'Impossible d’enregistrer les informations et le forfait du client.' }, { status: 500 });
  }
}
