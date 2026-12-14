import { isActiveReservation, validDate } from "@/lib/reservations.mjs";
import { NextResponse } from 'next/server';
import { createHash } from 'node:crypto';
import { signingData, version } from '../../location-photobooth/contract.mjs';
import Stripe from 'stripe';
import { Resend } from 'resend';
import { requireUser, unauthorized } from '@/lib/apiAuth';
import { adminDb, admin } from '@/lib/firebaseAdmin';
import { rateLimit } from '@/lib/rateLimit';

export async function POST(req) {
  try {
    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
    const limited = rateLimit(req, 'checkout', 8);
    if (limited) return limited;
    const body = await req.json();

    // La location inclut l'accès PRO PartyLens pour le compte du locataire.
    if (body.purchaseType === 'photobooth_rental') {
      const rentalUser = await requireUser(req);
      if (!rentalUser?.email) return unauthorized();
      const required = ['date', 'name', 'email', 'phone', 'address'];
      if (required.some((key) => !String(body[key] || '').trim())) {
        return NextResponse.json({ error: 'Informations de réservation incomplètes.' }, { status: 400 });
      }
      const date = String(body.date);
      const routeMinutes = Number(body.routeMinutes);
      const printsQuantity = Number(body.printsQuantity) || 0;
      const depositPaymentMethod = ['card', 'cheque'].includes(body.depositPaymentMethod) ? body.depositPaymentMethod : 'card';
      const contractToken = String(body.contractToken || '');
      if (rentalUser.email?.trim().toLowerCase() !== String(body.email).trim().toLowerCase()) return NextResponse.json({ error: 'Utilise la même adresse e-mail que ton compte PartyLens.' }, { status: 403 });
      const contractSnap = contractToken ? (await adminDb.collection('photoboothContractCodes').where('contractToken', '==', contractToken).limit(1).get()) : null;
      const contractData = contractSnap?.empty ? null : contractSnap?.docs?.[0]?.data();
      if (!contractData?.verified || contractData.email !== String(body.email).trim().toLowerCase() ||
          !(contractData.expiresAt?.toMillis() > Date.now()) || contractData.usedAt ||
          contractData.fingerprint !== createHash('sha256').update(signingData(body)).digest('hex')) return NextResponse.json({ error: 'Le contrat doit être signé et validé par code e-mail avant le paiement.' }, { status: 400 });
      const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris" }).format(new Date());
      if (!validDate(date) || date < today) return NextResponse.json({ error: "Date de location invalide." }, { status: 400 });
      if ( !Number.isFinite(routeMinutes) || routeMinutes < 0 || routeMinutes > 90) return NextResponse.json({ error: 'Cette adresse dépasse la zone habituelle de 1 h 30.' }, { status: 400 });
      if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(body.deliveryTime || '') || body.deliveryTime !== body.pickupTime) return NextResponse.json({ error: 'Les horaires de livraison et de retrait doivent être identiques.' }, { status: 400 });
      if (printsQuantity < 0 || printsQuantity % 100 !== 0) return NextResponse.json({ error: 'Les impressions doivent être choisies par tranches de 100.' }, { status: 400 });
      const availabilityRef = adminDb.collection('photoboothAvailability').doc(date);
      const holdRef = adminDb.collection('photoboothReservations').doc();
      const siteOrigin = new URL(req.url).origin;
      const deliveryFee = Math.max(15, Math.ceil(routeMinutes / 30) * 15);
      const depositAmount = 300;
      const rentalTotalEuros = 159 + deliveryFee + (body.projector ? 50 : 0) + printsQuantity * 0.2;
      const totalEuros = rentalTotalEuros + (depositPaymentMethod === 'card' ? depositAmount : 0);
      const total = Math.round(totalEuros * 100);

      const session = await stripe.checkout.sessions.create({
        mode: 'payment',
        line_items: [{ price_data: { currency: 'eur', product_data: { name: `Location photobooth — ${date}` }, unit_amount: total }, quantity: 1 }],
        payment_method_types: ['card'],
        allow_promotion_codes: true,
        success_url: `${siteOrigin}/location-photobooth?payment=success&date=${encodeURIComponent(date)}&session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${siteOrigin}/location-photobooth?payment=cancelled`,
        customer_email: String(body.email).trim().toLowerCase(),
        client_reference_id: rentalUser.uid,
        metadata: {
          purchaseType: 'photobooth_rental', reservationId: holdRef.id, userId: rentalUser.uid, date,
          name: String(body.name).slice(0, 120), email: String(body.email).trim().toLowerCase().slice(0, 254), phone: String(body.phone).slice(0, 40), address: String(body.address).slice(0, 300),
          deliveryTime: String(body.deliveryTime || '10:00'), pickupTime: String(body.pickupTime || '10:00'), projector: body.projector ? 'true' : 'false', printsQuantity: String(printsQuantity), routeMinutes: String(routeMinutes), distanceMeters: String(Number(body.distanceMeters) || 0), deliveryFee: String(deliveryFee), rentalTotal: String(rentalTotalEuros), depositAmount: String(depositAmount), depositPaymentMethod, total: String(totalEuros), contractName: String(body.contractName || '').slice(0, 120), contractApproval: String(body.contractApproval || '').slice(0, 120), contractIp: String(contractData.ipAddress || '').slice(0, 80)
        }
      });

      try {
        await adminDb.runTransaction(async (transaction) => {
          const existing = await transaction.get(availabilityRef);
          if (existing.exists && existing.data()?.status !== 'available') throw new Error('Cette date vient d’être prise. Choisis une autre date.');
          const sameDate = await transaction.get(adminDb.collection('photoboothReservations').where('date', '==', date));
          if (sameDate.docs.some(doc => isActiveReservation(doc.data()))) {
            throw new Error('Cette date vient d’être prise. Choisis une autre date.');
          }
          const proof = contractSnap.docs[0].ref;
          const currentProof = (await transaction.get(proof)).data();
          if (!currentProof || currentProof.usedAt || !(currentProof.expiresAt.toMillis() > Date.now())) {
            throw new Error('Validation expirée ou déjà utilisée. Demande un nouveau code.');
          }
          transaction.update(proof, { usedAt: admin.firestore.FieldValue.serverTimestamp() });
          transaction.set(availabilityRef, { date, status: 'pending', label: 'Paiement en attente', reservationId: holdRef.id, paymentSessionId: session.id });
          transaction.set(holdRef, { date, userId: rentalUser.uid, name: String(body.name).slice(0, 120), email: String(body.email).trim().toLowerCase().slice(0, 254), phone: String(body.phone).slice(0, 40), address: String(body.address).slice(0, 300), deliveryTime: String(body.deliveryTime || '10:00'), pickupTime: String(body.pickupTime || body.deliveryTime || '10:00'), projector: Boolean(body.projector), printsQuantity, routeMinutes, distanceMeters: Number(body.distanceMeters) || 0, deliveryFee, rentalPrice: 159, rentalTotal: rentalTotalEuros, depositAmount, depositPaymentMethod, depositStatus: depositPaymentMethod === 'card' ? 'pending' : 'cheque_pending', total: totalEuros, paymentStatus: 'pending', status: 'awaiting_payment', paymentSessionId: session.id, contractSigned: Boolean(body.contractAccepted), contractName: String(body.contractName || '').slice(0, 120), contractApproval: String(body.contractApproval || '').slice(0, 120), contractIp: String(contractData.ipAddress || '').slice(0, 80), contractSignature: String(body.contractSignature || '').slice(0, 200000), contractVersion: version, contractFingerprint: contractData.fingerprint, contractSignedAt: contractData.verifiedAt, createdAt: admin.firestore.FieldValue.serverTimestamp() });
        });
      } catch (holdError) {
        await stripe.checkout.sessions.expire(session.id).catch(() => {});
        throw holdError;
      }
      return NextResponse.json({ url: session.url });
    }

    const authUser = await requireUser(req);
    if (!authUser?.email) return unauthorized();

    if (body.purchaseType === 'product_order') {
      const cartItems = Array.isArray(body.cartItems) ? body.cartItems : [];
      if (!cartItems.length || cartItems.length > 30) return NextResponse.json({ error: 'Panier vide ou trop volumineux.' }, { status: 400 });
      const siteOrigin = new URL(req.url).origin;

      // Never trust prices, names, or quantities sent by the browser.
      let normalizedItems;
      try {
        normalizedItems = await Promise.all(cartItems.map(async (item) => {
          const productId = String(item?.id || '');
          const quantity = Number(item?.quantity);
          if (!productId || productId.length > 200 || !Number.isInteger(quantity) || quantity < 1 || quantity > 99) {
            throw new Error('Un article du panier est invalide.');
          }
          const productSnap = await adminDb.collection('products').doc(productId).get();
          if (!productSnap.exists || productSnap.data()?.active === false) throw new Error('Un article du panier n’est plus disponible.');
          const product = productSnap.data();
          const price = Number(product.price);
          if (!Number.isFinite(price) || price < 0 || price > 100000) throw new Error('Le prix d’un article est invalide.');
          const customization = product.customizable ? String(item.customization || '').trim().slice(0, 2000) : '';
          if (product.customizable && !customization) throw new Error('Ajoute les détails de personnalisation demandés.');
          return { id: productId, name: String(product.name || 'Article PartyLens').slice(0, 250), price, quantity, customization };
        }));
      } catch (validationError) {
        return NextResponse.json({ error: validationError.message || 'Un article du panier est invalide.' }, { status: 400 });
      }
      const lineItems = normalizedItems.map((item) => ({
        price_data: {
          currency: 'eur',
          product_data: { name: item.name },
          unit_amount: Math.round(item.price * 100)
        },
        quantity: item.quantity
      }));

      const session = await stripe.checkout.sessions.create({
        mode: 'payment',
        line_items: lineItems,
        payment_method_types: ['card'],
        allow_promotion_codes: true,
        success_url: `${siteOrigin}/boutique?success=1`,
        cancel_url: `${siteOrigin}/boutique?canceled=1`,
        client_reference_id: authUser.uid,
        customer_email: authUser.email || undefined,
        metadata: {
          purchaseType: 'product_order',
          userId: authUser.uid,
          customerName: String(body.customerName || '').slice(0, 150)
        }
      });
      await adminDb.collection('orders').doc(session.id).set({
        userId: authUser.uid,
        email: body.customerEmail || authUser.email || '',
        customerName: String(body.customerName || '').slice(0, 150),
        customerAddress: String(body.customerAddress || '').slice(0, 300),
        items: normalizedItems,
        amountTotal: lineItems.reduce((sum, item) => sum + item.price_data.unit_amount * item.quantity, 0),
        currency: 'eur',
        stripeSessionId: session.id,
        status: 'pending',
        createdAt: admin.firestore.FieldValue.serverTimestamp()
      });
      return NextResponse.json({ url: session.url });
    }

    const {
      planId,
      billingCycle,
      usbQty = 0,
      userId,
      eventName,
      eventId,
      shippingInfo,
      success_url: customSuccessUrl,
      cancel_url: customCancelUrl
    } = body;

    // Identifiants Prix Stripe
    const STRIPE_PRICES = {
      forfait_999: "price_1TTRIL0kxrnMCRhvsIs6fydu", 
      forfait_2499: "price_1TTRII0kxrnMCRhvd9j5QlZX", 
      usb: "price_1TTRIK0kxrnMCRhvZZGwImVJ",         
    };

    if (!['unique', 'pro', 'usb_only'].includes(planId) || !Number.isSafeInteger(usbQty) || usbQty < 0 ||
        (planId === 'usb_only' && !eventId)) {
      return NextResponse.json({ error: 'Forfait ou quantité de clés USB invalide.' }, { status: 400 });
    }
    if (!userId || userId !== authUser.uid) {
      return NextResponse.json({ error: "Utilisateur manquant." }, { status: 400 });
    }

    if (authUser.email?.trim().toLowerCase() === 'damiendenne.nicolastual@outlook.fr' && planId !== 'usb_only') {
      return NextResponse.json({ error: "Le compte propriétaire PartyLens bénéficie de l’accès gratuit." }, { status: 403 });
    }

    const lineItems = [];

    // Logique d'ajout des articles dans le panier Stripe
    if (planId === 'usb_only') {
      if (typeof eventId !== 'string' || eventId.includes('/')) {
        return NextResponse.json({ error: "Soirée invalide." }, { status: 400 });
      }
      const event = (await adminDb.collection('events').doc(eventId).get()).data();
      if (event?.userId !== authUser.uid || event.usbPaid) {
        return NextResponse.json({ error: "Commande indisponible pour cette soirée." }, { status: 409 });
      }
      lineItems.push({ price: STRIPE_PRICES.usb, quantity: 1 });
    } else {
      if (planId === 'unique') {
        lineItems.push({ price: STRIPE_PRICES.forfait_999, quantity: 1 });
      } else if (planId === 'pro') {
        lineItems.push({ price: STRIPE_PRICES.forfait_2499, quantity: 1 });
      }
      
      if (usbQty > 0) {
        lineItems.push({ price: STRIPE_PRICES.usb, quantity: usbQty });
      }
    }

    if (lineItems.length === 0) {
      return NextResponse.json({ error: "Aucun produit Stripe sélectionné." }, { status: 400 });
    }

    const sessionMode = 'payment';
    const purchaseType = planId === 'usb_only' ? 'extra_usb_event' : 'subscription_upgrade';

    // Gestion dynamique des URLs de redirection
    let finalSuccessUrl = `https://www.partylens.fr/admin?success=true&session_id={CHECKOUT_SESSION_ID}`;
    let finalCancelUrl = `https://www.partylens.fr/admin?canceled=true`;
    
    if (customSuccessUrl && customSuccessUrl.startsWith('https://www.partylens.fr/')) {
      finalSuccessUrl = customSuccessUrl + (customSuccessUrl.includes('?') ? '&' : '?') + "session_id={CHECKOUT_SESSION_ID}";
    }
    if (customCancelUrl && customCancelUrl.startsWith('https://www.partylens.fr/')) {
      finalCancelUrl = customCancelUrl;
    }

    // Configuration de la session Stripe Checkout
    const sessionData = {
      payment_method_types: ['card'],
      line_items: lineItems,
      mode: sessionMode,
      allow_promotion_codes: true,
      success_url: finalSuccessUrl,
      cancel_url: finalCancelUrl,
      client_reference_id: userId,
      customer_email: authUser.email,
      metadata: {
        purchaseType,
        planName: planId.toUpperCase(),
        usbQty: String(usbQty),
        billingCycle: billingCycle || 'Unique',
        userId: userId,
        eventId: eventId || '',
        eventName: eventName || '',
        shippingName: shippingInfo?.name || '',
        shippingAddress: shippingInfo?.address || '',
        shippingZip: shippingInfo?.zip || '',
        shippingCity: shippingInfo?.city || '',
        shippingPhone: shippingInfo?.phone || ''
      }
    };

    const session = await stripe.checkout.sessions.create(sessionData);

    return NextResponse.json({ url: session.url });

  } catch (error) {
    console.error("Erreur Stripe Checkout API :", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
