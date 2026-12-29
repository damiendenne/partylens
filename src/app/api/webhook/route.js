import { matchesPendingPayment, matchesHold } from "@/lib/reservations.mjs";
import { NextResponse } from 'next/server';
import Stripe from 'stripe';
import { adminDb, admin } from '@/lib/firebaseAdmin';
import { Resend } from 'resend';
import { buildRentalInvoicePdf, buildSignedRentalContractPdf, readPublicImageData } from '@/lib/photoboothDocuments.mjs';
import { sendTransactionalMail } from '@/lib/contractMail.mjs';

export const runtime = 'nodejs';
export const maxDuration = 60;

function reservationEmailFromMetadata(session) {
  const email = String(session.metadata?.email || '').trim().toLowerCase();
  return /^\S+@\S+\.\S+$/.test(email) ? email : '';
}

export async function POST(req) {
  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
  const body = await req.text();
  const signature = req.headers.get('stripe-signature');

  let event;

  try {
    event = stripe.webhooks.constructEvent(
      body,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET
    );
  } catch (err) {
    console.error("❌ Erreur de signature Webhook :", err.message);
    return NextResponse.json({ error: "Signature invalide" }, { status: 400 });
  }

  // --- TRAITEMENT DU PREMIER PAIEMENT (CHECKOUT) ---
  if (event.type === 'checkout.session.completed') {
    const session = event.data.object;
    const eventMarker = adminDb.collection('stripeWebhookEvents').doc(event.id);
    if (!['paid', 'no_payment_required'].includes(session.payment_status)) {
      return NextResponse.json({ received: true, unpaid: true });
    }
    const claim = await adminDb.runTransaction(async tx => {
      const current = (await tx.get(eventMarker)).data();
      if (current?.status === 'completed') return 'completed';
      const lastAttempt = current?.lastAttemptAt || current?.createdAt;
      if (current?.status === 'processing' && Date.now() - lastAttempt?.toMillis() < 300000) return 'busy';
      const now = admin.firestore.FieldValue.serverTimestamp();
      tx.set(eventMarker, {
        type: event.type, status: 'processing', lastAttemptAt: now,
        ...(!current ? { usbCounted: false, createdAt: now } : {})
      }, { merge: true });
      return 'claimed';
    });
    if (claim === 'completed') return NextResponse.json({ received: true, duplicate: true });
    if (claim === 'busy') return NextResponse.json({ error: 'Paiement en cours de traitement.' }, { status: 503 });
    const userId = session.client_reference_id;
    const customerEmail = session.customer_details?.email || session.customer_email;

    const {
      purchaseType,
      planName,
      billingCycle,
      eventName,
      eventId,
      frameId,
      shippingName,
      shippingAddress,
      shippingZip,
      shippingCity,
      shippingPhone
    } = session.metadata || {};

    console.log(`💰 Paiement reçu (Type: ${purchaseType}) pour l'utilisateur : ${userId}`);

    if (purchaseType === 'buzzlive_room') {
      const roomId = session.metadata?.roomId;
      const hostUid = session.metadata?.hostUid;
      if (!roomId || !hostUid || session.client_reference_id !== hostUid || session.amount_subtotal !== 499 ||
          session.amount_total > 499 || session.currency !== 'eur') {
        await eventMarker.update({ status: 'failed', lastError: 'Paiement BuzzLive invalide', failedAt: admin.firestore.FieldValue.serverTimestamp() });
        return NextResponse.json({ error: 'Paiement BuzzLive invalide.' }, { status: 400 });
      }
      const roomRef = adminDb.collection('blindTestRooms').doc(roomId);
      await adminDb.runTransaction(async tx => {
        const room = (await tx.get(roomRef)).data();
        if (!room || room.hostUid !== hostUid) throw new Error('Salon BuzzLive introuvable.');
        // A duplicate notification must not restart the DJ window or change the video clock.
        if (!room.paid) tx.update(roomRef, { paid: true, paidAt: admin.firestore.FieldValue.serverTimestamp() });
      });
      await eventMarker.update({ status: 'completed', completedAt: admin.firestore.FieldValue.serverTimestamp() });
      return NextResponse.json({ received: true });
    } else if (purchaseType === 'photobooth_rental') {
      try {
        const reservationId = session.metadata?.reservationId;
        const date = session.metadata?.date;
        const reservationRef = adminDb.collection('photoboothReservations').doc(reservationId);
        const availabilityRef = adminDb.collection('photoboothAvailability').doc(date);
        await adminDb.runTransaction(async (transaction) => {
          const reservationSnap = await transaction.get(reservationRef);
          const availabilitySnap = await transaction.get(availabilityRef);
          if (!reservationSnap.exists) throw new Error('Réservation photobooth introuvable.');
          const booking = reservationSnap.data();
          const rentalUserId = session.client_reference_id || session.metadata.userId;
          if (!rentalUserId || rentalUserId !== booking.userId || (session.metadata.userId && rentalUserId !== session.metadata.userId)) {
            throw new Error('Compte de location incohérent.');
          }
          if (booking.stripeSessionId === session.id && booking.paymentStatus === 'paid' && booking.status === 'confirmed') return;
          if (!matchesPendingPayment(booking, session.id, date)) throw new Error("Cette réservation ne correspond plus au paiement.");
          if (availabilitySnap.exists && availabilitySnap.data()?.reservationId !== reservationId) throw new Error('La date photobooth est déjà utilisée.');
          const userRef = adminDb.collection('users').doc(rentalUserId);
          const profile = (await transaction.get(userRef)).data();
          transaction.update(reservationRef, { status: 'confirmed', paymentStatus: 'paid', depositStatus: session.metadata?.depositPaymentMethod === 'cheque' ? 'cheque_pending' : 'held', depositPaymentMethod: session.metadata?.depositPaymentMethod || 'card', stripeSessionId: session.id, paymentIntentId: session.payment_intent || '', paidAt: admin.firestore.FieldValue.serverTimestamp(), updatedAt: admin.firestore.FieldValue.serverTimestamp() });
          transaction.set(availabilityRef, { date, status: 'reserved', label: 'Réservé', reservationId, paymentSessionId: session.id, updatedAt: admin.firestore.FieldValue.serverTimestamp() }, { merge: true });
          transaction.set(userRef, {
            ...(profile?.plan === 'VIP GOLD' ? {} : { plan: 'PRO', billingCycle: 'Inclus avec location photobooth' }),
            status: 'active',
            lastPaymentDate: admin.firestore.FieldValue.serverTimestamp(),
            photoboothRentalAccess: true,
            photoboothRentalReservationId: reservationId,
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
          }, { merge: true });
        });
        if (customerEmail || reservationEmailFromMetadata(session)) {
          const reservation = (await reservationRef.get()).data();
          if (!reservation?.confirmationEmailSentAt) try {
            const recipient = customerEmail || reservation?.email || reservationEmailFromMetadata(session);
            if (!recipient) throw new Error('Adresse e-mail client absente de la réservation.');
            const [logo, owner] = await Promise.all([readPublicImageData("logo-partylens.png"), readPublicImageData("signature-damien.png")]);
            const contractPdf = buildSignedRentalContractPdf(reservation, logo, owner);
            const invoicePdf = buildRentalInvoicePdf(reservation, `PL-${reservationId.slice(0, 8).toUpperCase()}`, new Date(), logo);
            const contractBytes = Buffer.from(contractPdf.output("arraybuffer"));
            const invoiceBytes = Buffer.from(invoicePdf.output("arraybuffer"));
            for (const [label, bytes] of [["contrat", contractBytes], ["facture", invoiceBytes]]) {
              if (bytes.length < 500 || bytes.subarray(0, 5).toString("ascii") !== "%PDF-") {
                throw new Error(`Le PDF ${label} généré est vide ou invalide.`);
              }
            }
            const attachments = [
              { name: `Contrat-PartyLens-${date}.pdf`, content: contractBytes.toString("base64"), contentType: "application/pdf" },
              { name: `Facture-PartyLens-${reservationId.slice(0, 8).toUpperCase()}.pdf`, content: invoiceBytes.toString("base64"), contentType: "application/pdf" },
            ];
            const mailProvider = await sendTransactionalMail({
              to: recipient,
              subject: "Merci pour votre achat - PartyLens",
              html: `<div style="font-family:Arial,sans-serif;max-width:640px;margin:auto;color:#271b2b"><div style="background:#271b2b;padding:28px;text-align:center"><img src="https://www.partylens.fr/logo-partylens.png" alt="PartyLens" style="max-width:190px;background:#fff;border-radius:12px;padding:8px"></div><div style="padding:30px"><h1 style="color:#922956">Merci pour votre achat !</h1><p>Bonjour ${reservation.name},</p><p>Votre paiement est confirmé et votre location photobooth PartyLens est réservée pour le <strong>${date.split("-").reverse().join("/")}</strong>.</p><p>Livraison prévue à <strong>${reservation.deliveryTime}</strong>, retrait le lendemain à <strong>${reservation.pickupTime}</strong>.</p><p>Vous trouverez en pièces jointes votre contrat de location signé et votre facture détaillée.</p><p>Conservez précieusement ces documents. Pour toute question : <a href="mailto:contact@partylens.fr">contact@partylens.fr</a>.</p><p style="margin-top:30px">À bientôt,<br><strong>Damien Denne - PartyLens France</strong></p></div></div>`,
              attachments,
            });
            if (!mailProvider) throw new Error('Resend et Brevo ont refusé l’e-mail de confirmation.');
            await reservationRef.update({ confirmationEmailSentAt: admin.firestore.FieldValue.serverTimestamp(), confirmationEmailProvider: mailProvider });
          } catch (emailError) {
            console.error('E-mail confirmation photobooth non envoyé :', emailError);
            throw emailError;
          }
        }
        await eventMarker.update({ status: 'completed', completedAt: admin.firestore.FieldValue.serverTimestamp() });
      } catch (error) {
        console.error('Erreur réservation photobooth après paiement :', error);
        await eventMarker.update({ status: 'failed', lastError: String(error?.message || error).slice(0, 500), failedAt: admin.firestore.FieldValue.serverTimestamp() }).catch(() => {});
        return NextResponse.json({ error: 'Réservation photobooth non finalisée' }, { status: 500 });
      }
      return NextResponse.json({ received: true });
    }

    if (!userId) {
      await eventMarker.update({ status: 'failed', lastError: "Pas d'ID utilisateur", failedAt: admin.firestore.FieldValue.serverTimestamp() }).catch(() => {});
      return NextResponse.json({ error: "Pas d'ID utilisateur" }, { status: 400 });
    }

    try {
      // 1. Déblocage de cadre spécifique
      if (purchaseType === 'frame_unlock') {
        if (!eventId || !frameId) throw new Error("Infos manquantes pour le déblocage de cadre");

        await adminDb.collection('events').doc(eventId).update({
          unlockedFrames: admin.firestore.FieldValue.arrayUnion(frameId),
          updatedAt: admin.firestore.FieldValue.serverTimestamp()
        });
        console.log(`✅ Cadre ${frameId} débloqué pour la soirée ${eventId}`);
      }

      // 2. Commande Clé USB seule ou supplémentaire
      else if (purchaseType === 'extra_usb_event') {
        if (!eventId) throw new Error("eventId manquant pour la commande USB");

        const eventRef = adminDb.collection('events').doc(eventId);
        const shippingInfo = {
          name: shippingName || '',
          address: shippingAddress || '',
          zip: shippingZip || '',
          city: shippingCity || '',
          phone: shippingPhone || ''
        };

        const updateData = {
          paymentStatus: "paid",
          usbPaid: true,
          usbOrdered: true,
          usbStatus: "validée",
          paidAt: admin.firestore.FieldValue.serverTimestamp(),
          updatedAt: admin.firestore.FieldValue.serverTimestamp()
        };

        const hasShippingInfo = Object.values(shippingInfo).some(val => typeof val === 'string' && val.trim() !== '');
        // Delivery details belong to the private order, never the public event.

        const userRef = adminDb.collection('users').doc(userId);
        await adminDb.runTransaction(async (transaction) => {
          const [currentMarker, currentEvent] = await Promise.all([
            transaction.get(eventMarker),
            transaction.get(eventRef),
          ]);
          if (!currentEvent.exists) throw new Error('Soirée introuvable pour la commande USB.');
          if (currentEvent.data().userId !== userId) throw new Error('Propriétaire de la soirée incohérent.');
          transaction.set(adminDb.collection('orders').doc(session.id), {
            userId, eventId, productType: 'extra_usb_event', ...(hasShippingInfo ? { shippingInfo } : {}),
            email: customerEmail || '', customerName: shippingInfo.name,
            items: [{ name: 'Clé USB souvenir', quantity: 1, price: (session.amount_total || 0) / 100 }],
            amountTotal: session.amount_total || 0, currency: session.currency || 'eur',
            status: 'paid', stripeSessionId: session.id, createdAt: admin.firestore.FieldValue.serverTimestamp()
          }, { merge: true });
          const alreadyCounted = currentMarker.data()?.usbCounted === true;
          transaction.set(eventRef, updateData, { merge: true });
          transaction.set(userRef, {
            ...(alreadyCounted ? {} : { usedUsb: admin.firestore.FieldValue.increment(1) }),
            lastUsbOrderDate: admin.firestore.FieldValue.serverTimestamp(),
            updatedAt: admin.firestore.FieldValue.serverTimestamp()
          }, { merge: true });
          transaction.update(eventMarker, { usbCounted: true });
        });

        console.log(`✅ Soirée "${eventName}" mise à jour après paiement USB`);
      }

      // 3. Achat d'un forfait ou pack (UNIQUE / PRO)
      else if (purchaseType === 'product_order') {
        let items = [];
        try { items = JSON.parse(session.metadata?.items || '[]'); } catch (error) { console.error('Panier Stripe illisible:', error.message); }
        const paidOrder = {
          userId,
          email: customerEmail || '',
          customerName: session.metadata?.customerName || '',
          amountTotal: session.amount_total || 0,
          currency: session.currency || 'eur',
          stripeSessionId: session.id,
          status: 'paid',
          createdAt: admin.firestore.FieldValue.serverTimestamp()
        };
        if (items.length) paidOrder.items = items;
        await adminDb.collection('orders').doc(session.id).set(paidOrder, { merge: true });
      }

      // 4. Achat d'un forfait ou pack (UNIQUE / PRO)
      else {
        if (purchaseType !== 'subscription_upgrade' && !planName) throw new Error('Type de commande inconnu.');
        const cleanPlanName = planName ? planName.trim().toUpperCase() : 'UNIQUE';
        const usbQuantity = (cleanPlanName === 'PRO' ? 1 : 0) + Number(session.metadata?.usbQty || 0);

        const order = {
          userId,
          email: customerEmail || '',
          customerName: session.customer_details?.name || session.metadata?.customerName || '',
          planName: cleanPlanName,
          usbQuantity,
          billingCycle: billingCycle || 'Unique',
          productType: 'subscription_upgrade',
          amountTotal: session.amount_total || 0,
          currency: session.currency || 'eur',
          stripeSessionId: session.id,
          invoiceNumber: session.invoice || session.id,
          status: 'paid',
          createdAt: admin.firestore.FieldValue.serverTimestamp(),
        };
        // The confirmation and access must be saved together.
        const userRef = adminDb.collection('users').doc(userId);
        await adminDb.runTransaction(async tx => {
          const profile = (await tx.get(userRef)).data();
          tx.set(userRef, {
            ...(profile?.plan === 'VIP GOLD' ? {} : {
              plan: cleanPlanName, usbQuantity, billingCycle: order.billingCycle, manualPlanOverride: false,
            }),
            status: 'active',
            lastPaymentDate: admin.firestore.FieldValue.serverTimestamp(),
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
          }, { merge: true });
          tx.set(adminDb.collection('orders').doc(session.id), order, { merge: true });
        });

        console.log(`✅ Pack ${cleanPlanName} activé pour l'utilisateur ${userId}`);
      }

      // --- ENVOI OPTIONNEL D'UN EMAIL DE CONFIRMATION AVEC RESEND ---
      if (customerEmail && process.env.RESEND_API_KEY) {
        await new Resend(process.env.RESEND_API_KEY).emails.send({
          from: 'PartyLens <contact@partylens.fr>',
          to: [customerEmail],
          subject: '🎉 Confirmation de votre commande PartyLens !',
          html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; background-color: #140427; color: #ffffff; padding: 40px; border-radius: 24px;">
              <h1 style="color: #D080A0; font-style: italic; text-align: center;">PARTYLENS</h1>
              <p style="text-align: center; color: #cbd5e1;">Paiement confirmé ! Votre commande pour <strong>${String(eventName || 'votre soirée').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')}</strong> a bien été validée.</p>
            </div>
          `
        }).catch(err => console.error("Erreur envoi email webhook :", err));
      }

      await eventMarker.update({ status: 'completed', completedAt: admin.firestore.FieldValue.serverTimestamp() });

    } catch (error) {
      console.error("❌ Erreur Firebase lors du traitement Webhook :", error);
      await eventMarker.update({ status: 'failed', lastError: String(error?.message || error).slice(0, 500), failedAt: admin.firestore.FieldValue.serverTimestamp() }).catch(() => {});
      return NextResponse.json({ error: "Erreur base de données" }, { status: 500 });
    }
  }

  if (event.type === 'checkout.session.expired') {
    const session = event.data.object;
    if (session.metadata?.purchaseType === 'photobooth_rental') {
      const reservationId = session.metadata?.reservationId;
      const date = session.metadata?.date;
      if (!date || !reservationId) return NextResponse.json({ error: 'Référence manquante.' }, { status: 400 });
      const reservationRef = adminDb.collection('photoboothReservations').doc(reservationId);
      const availabilityRef = adminDb.collection('photoboothAvailability').doc(date);
      await adminDb.runTransaction(async tx => {
        const booking = (await tx.get(reservationRef)).data();
        const slot = (await tx.get(availabilityRef)).data();
        if (booking && !matchesPendingPayment(booking, session.id, date)) return;
        if (booking) tx.delete(reservationRef);
        if (matchesHold(slot, session.id, reservationId)) tx.delete(availabilityRef);
      });
    }
  }

  // --- TRAITEMENT DU RENOUVELLEMENT MENSUEL AUTOMATIQUE ---
  if (event.type === 'invoice.paid') {
    const invoice = event.data.object;
    
    if (invoice.billing_reason === 'subscription_cycle') {
      const subscriptionId = invoice.subscription;
      
      try {
        const subscription = await stripe.subscriptions.retrieve(subscriptionId);
        const { userId, planName } = subscription.metadata || {};

        if (userId) {
          await adminDb.collection('users').doc(userId).set({
            status: "active",
            lastPaymentDate: admin.firestore.FieldValue.serverTimestamp(),
            updatedAt: admin.firestore.FieldValue.serverTimestamp()
          }, { merge: true });
          console.log(`🔄 RENOUVELLEMENT AUTO : Abonnement prolongé pour ${userId} (Plan: ${planName})`);
        }
      } catch (error) {
        console.error("❌ Erreur lors du renouvellement automatique :", error);
        return NextResponse.json({ error: 'Renouvellement non traité.' }, { status: 500 });
      }
    }
  }

  return NextResponse.json({ received: true });
}
