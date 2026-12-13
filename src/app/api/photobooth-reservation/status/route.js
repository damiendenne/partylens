import { NextResponse } from "next/server";
import Stripe from "stripe";
import { Resend } from "resend";
import { admin, adminDb } from "@/lib/firebaseAdmin";
import { isAdminUser, requireUser, unauthorized } from "@/lib/apiAuth";

const resend = new Resend(process.env.RESEND_API_KEY);
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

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
      await stripe.refunds.create({ payment_intent: reservation.paymentIntentId, amount: Math.round(Number(reservation.depositAmount || 300) * 100), reason: "requested_by_customer" });
      await reservationRef.update({ depositStatus: "refunded", depositRefundedAt: admin.firestore.FieldValue.serverTimestamp(), updatedAt: admin.firestore.FieldValue.serverTimestamp() });
      return NextResponse.json({ success: true, depositStatus: "refunded" });
    }
    if (reservationId && ["paid", "unpaid"].includes(paymentStatus)) {
      await adminDb.collection("photoboothReservations").doc(reservationId).update({ paymentStatus, updatedAt: admin.firestore.FieldValue.serverTimestamp() });
      return NextResponse.json({ success: true, paymentStatus });
    }
    if (!reservationId || !["confirmed", "cancelled"].includes(status)) {
      return NextResponse.json({ error: "Action invalide." }, { status: 400 });
    }

    const reservationRef = adminDb.collection("photoboothReservations").doc(reservationId);
    const reservationSnap = await reservationRef.get();
    if (!reservationSnap.exists) return NextResponse.json({ error: "Demande introuvable." }, { status: 404 });

    const reservation = reservationSnap.data();
    if (!["pending", "confirmed"].includes(reservation.status) && status !== "cancelled") {
      return NextResponse.json({ error: "Cette demande est déjà traitée." }, { status: 409 });
    }

    const availabilityRef = adminDb.collection("photoboothAvailability").doc(reservation.date);
    if (status === "confirmed") {
      await adminDb.runTransaction(async (transaction) => {
        transaction.update(reservationRef, { status, updatedAt: admin.firestore.FieldValue.serverTimestamp() });
        transaction.set(availabilityRef, {
          date: reservation.date,
          status: "reserved",
          label: `Réservé — ${reservation.name || "Client"}`,
          reservationId,
          updatedAt: admin.firestore.FieldValue.serverTimestamp()
        }, { merge: true });
      });
    } else {
      await adminDb.runTransaction(async (transaction) => {
        const availabilitySnap = await transaction.get(availabilityRef);
        transaction.update(reservationRef, { status, updatedAt: admin.firestore.FieldValue.serverTimestamp() });
        if (availabilitySnap.exists && availabilitySnap.data()?.reservationId === reservationId) {
          transaction.delete(availabilityRef);
        }
      });
    }

    let emailSent = null;
    if (process.env.RESEND_API_KEY && reservation.email) {
      const confirmed = status === "confirmed";
      const cancelledConfirmed = status === "cancelled" && reservation.status === "confirmed";
      try {
        const result = await resend.emails.send({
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
    return NextResponse.json({ error: "Impossible de traiter cette demande." }, { status: 500 });
  }
}
