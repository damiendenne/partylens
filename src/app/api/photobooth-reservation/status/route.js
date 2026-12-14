import { validTransition } from "@/lib/reservations.mjs";
import { NextResponse } from "next/server";
import Stripe from "stripe";
import { Resend } from "resend";
import { admin, adminDb } from "@/lib/firebaseAdmin";
import { isAdminUser, requireUser, unauthorized } from "@/lib/apiAuth";

function safe(value) {
  return String(value || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

export async function POST(request) {
  const user = await requireUser(request);
  if (!isAdminUser(user)) return unauthorized();

  try {
    const { reservationId, status, paymentStatus, depositAction } = await request.json();
    if (reservationId && depositAction === "refund") {
      const reservationRef = adminDb.collection("photoboothReservations").doc(reservationId);
      const reservationSnap = await reservationRef.get();
      if (!reservationSnap.exists) return NextResponse.json({ error: "Réservation introuvable." }, { status: 404 });
      const reservation = reservationSnap.data();
      if (!reservation.paymentIntentId) return NextResponse.json({ error: "Aucun paiement Stripe associé." }, { status: 400 });
      if (reservation.depositStatus === "refunded") return NextResponse.json({ success: true, depositStatus: "refunded" });
      if (reservation.depositPaymentMethod !== "card" || reservation.depositStatus !== "held" ||
          Number(reservation.depositAmount) !== 300) {
        return NextResponse.json({ error: "Aucune caution par carte à rembourser." }, { status: 409 });
      }
      const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
      const refund = await stripe.refunds.create({
        payment_intent: reservation.paymentIntentId,
        amount: 30000,
        reason: "requested_by_customer"
      }, { idempotencyKey: "deposit-" + reservationId });
      if (refund.status !== "succeeded") {
        return NextResponse.json({ error: "Remboursement non confirmé. Vérifie son état dans Stripe." }, { status: 409 });
      }
      await reservationRef.update({ depositRefundId: refund.id, depositStatus: "refunded", depositRefundedAt: admin.firestore.FieldValue.serverTimestamp(), updatedAt: admin.firestore.FieldValue.serverTimestamp() });
      return NextResponse.json({ success: true, depositStatus: "refunded" });
    }
    if (reservationId && ["paid", "unpaid"].includes(paymentStatus)) {
      await adminDb.runTransaction(async tx => {
        const ref = adminDb.collection("photoboothReservations").doc(reservationId);
        const current = (await tx.get(ref)).data();
        if (current?.status !== "confirmed" || current.paymentSessionId) {
          throw new Error("Cette demande a déjà été traitée. Recharge l’agenda pour voir son état actuel.");
        }
        tx.update(ref, { paymentStatus, updatedAt: admin.firestore.FieldValue.serverTimestamp() });
      });
      return NextResponse.json({ success: true, paymentStatus });
    }
    if (!reservationId || !["confirmed", "cancelled"].includes(status)) {
      return NextResponse.json({ error: "Action invalide." }, { status: 400 });
    }

    const reservationRef = adminDb.collection("photoboothReservations").doc(reservationId);
    let reservation;
    await adminDb.runTransaction(async (transaction) => {
      const currentReservationSnap = await transaction.get(reservationRef);
      if (!currentReservationSnap.exists) throw new Error("Demande introuvable.");
      const currentReservation = currentReservationSnap.data();
      if (!validTransition(currentReservation.status, status)) {
        throw new Error("Cette demande a déjà été traitée. Recharge l’agenda pour voir son état actuel.");
      }
      if (!currentReservation.date) throw new Error("La demande n’a pas de date valide.");
      const currentAvailabilityRef = adminDb.collection("photoboothAvailability").doc(currentReservation.date);
      const currentAvailabilitySnap = await transaction.get(currentAvailabilityRef);
      reservation = currentReservation;

      if (status === "confirmed") {
        if (currentAvailabilitySnap.exists && currentAvailabilitySnap.data().reservationId !== reservationId) {
          throw new Error("Cette date est déjà associée à une autre réservation. Recharge l’agenda et vérifie le calendrier.");
        }
        transaction.update(reservationRef, { status, updatedAt: admin.firestore.FieldValue.serverTimestamp() });
        transaction.set(currentAvailabilityRef, {
          date: currentReservation.date,
          status: "reserved",
          label: "Réservé",
          reservationId,
          updatedAt: admin.firestore.FieldValue.serverTimestamp()
        }, { merge: true });
      } else {
        transaction.update(reservationRef, { status, updatedAt: admin.firestore.FieldValue.serverTimestamp() });
        if (currentAvailabilitySnap.exists && currentAvailabilitySnap.data()?.reservationId === reservationId) transaction.delete(currentAvailabilityRef);
      }
    });

    let emailSent = null;
    if (process.env.RESEND_API_KEY && reservation.email) {
      const confirmed = status === "confirmed";
      const cancelledConfirmed = status === "cancelled" && reservation.status === "confirmed";
      try {
        const result = await new Resend(process.env.RESEND_API_KEY).emails.send({
          from: "PartyLens <contact@partylens.fr>",
          to: [reservation.email],
          subject: confirmed ? `Réservation photobooth confirmée — ${reservation.date}` : cancelledConfirmed ? `Annulation de votre réservation photobooth — ${reservation.date}` : `Demande photobooth non retenue — ${reservation.date}`,
          html: `<div style="font-family:Arial,sans-serif;max-width:640px;margin:auto;color:#24113b"><h2 style="color:#D080A0">${confirmed ? "Votre réservation est confirmée" : cancelledConfirmed ? "Votre réservation a été annulée" : "Votre demande a été refusée"}</h2><p>Bonjour ${safe(reservation.name)},</p><p>${confirmed ? `Votre date du <strong>${safe(reservation.date)}</strong> est confirmée.` : cancelledConfirmed ? `Votre réservation du <strong>${safe(reservation.date)}</strong> a été annulée et la date est de nouveau disponible.` : `Nous ne pouvons malheureusement pas confirmer la date du <strong>${safe(reservation.date)}</strong>.`}</p>${confirmed ? `<p>Livraison : <strong>${safe(reservation.deliveryTime)}</strong><br>Retrait le lendemain : <strong>${safe(reservation.pickupTime)}</strong><br>Adresse : ${safe(reservation.address)}</p>` : ""}<p>PartyLens<br>contact@partylens.fr · 07 87 01 60 77</p></div>`
        });
        emailSent = !result?.error;
        if (!emailSent) console.error("E-mail de mise à jour réservation non envoyé:", result.error);
      } catch (emailError) {
        emailSent = false;
        console.error("E-mail de mise à jour réservation non envoyé:", emailError);
      }
    }

    return NextResponse.json({ success: true, status, emailSent });
  } catch (error) {
    console.error("Erreur statut réservation photobooth :", error);
    const knownError = ["Demande introuvable.", "Cette demande a déjà été traitée. Recharge l’agenda pour voir son état actuel.", "La demande n’a pas de date valide.", "Cette date est déjà associée à une autre réservation. Recharge l’agenda et vérifie le calendrier."].includes(error.message);
    return NextResponse.json({ error: knownError ? error.message : "Le serveur n’a pas pu traiter cette action. Recharge l’agenda et réessaie." }, { status: knownError ? 409 : 500 });
  }
}
