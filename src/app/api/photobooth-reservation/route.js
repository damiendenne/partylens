import { NextResponse } from "next/server";
import { rateLimit } from "@/lib/rateLimit";
import { adminDb } from "@/lib/firebaseAdmin";
import { Resend } from "resend";

const resend = new Resend(process.env.RESEND_API_KEY);
const emailPattern = /^\S+@\S+\.\S+$/;

export async function POST(request) {
  const limited = rateLimit(request, "photobooth-reservation", 5);
  if (limited) return limited;
  try {
    const body = await request.json();
    const { date, name, email, phone, address, deliveryTime, pickupTime, projector, printsQuantity, routeMinutes, distanceMeters, deliveryFee } = body;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date || "") || !name?.trim() || !emailPattern.test(email || "") || !phone?.trim() || !address?.trim()) return NextResponse.json({ error: "Renseigne la date, tes coordonnées et l’adresse complète." }, { status: 400 });
    if (Number(routeMinutes) > 90) return NextResponse.json({ error: "Cette adresse dépasse la zone habituelle de 1 h 30." }, { status: 422 });
    if (!/^\d{2}:\d{2}$/.test(deliveryTime || "") || deliveryTime !== pickupTime) return NextResponse.json({ error: "La livraison et le retrait doivent avoir la même heure pour une tranche de 24 heures." }, { status: 400 });
    const availabilityRef = adminDb.collection("photoboothAvailability").doc(date);
    const reservationRef = adminDb.collection("photoboothReservations").doc();
    await adminDb.runTransaction(async (transaction) => {
      const existing = await transaction.get(availabilityRef);
      if (existing.exists && ["reserved", "pending"].includes(existing.data()?.status)) throw new Error("Cette date vient d’être prise. Choisis une autre date.");
      transaction.set(availabilityRef, { date, status: "pending", label: "Demande en attente" });
      transaction.set(reservationRef, { date, name: name.trim().slice(0, 120), email: email.trim().toLowerCase().slice(0, 254), phone: phone.trim().slice(0, 40), address: address.trim().slice(0, 300), deliveryTime, pickupTime, projector: Boolean(projector), printsQuantity: Number(printsQuantity) || 0, routeMinutes: Number(routeMinutes), distanceMeters: Number(distanceMeters) || 0, deliveryFee: Number(deliveryFee) || 15, rentalPrice: 159, paymentStatus: "unpaid", status: "pending", createdAt: new Date() });
    });
    try {
      if (process.env.RESEND_API_KEY) await resend.emails.send({ from: "PartyLens <contact@partylens.fr>", to: ["contact@partylens.fr"], replyTo: email.trim().toLowerCase(), subject: `Nouvelle demande photobooth — ${date}`, html: `<h2>Nouvelle demande de location photobooth</h2><p><strong>Date :</strong> ${date}</p><p><strong>Client :</strong> ${name}</p><p><strong>E-mail :</strong> ${email}</p><p><strong>Téléphone :</strong> ${phone}</p><p><strong>Adresse complète :</strong> ${address}</p><p><strong>Trajet :</strong> ${routeMinutes} minutes</p><p><strong>Frais de trajet/livraison/installation :</strong> ${deliveryFee} €</p><p><strong>Livraison :</strong> ${deliveryTime}</p><p><strong>Retrait le lendemain :</strong> ${pickupTime}</p><p><strong>Vidéoprojecteur :</strong> ${projector ? "Oui" : "Non"}</p><p><strong>Impressions différées livrées à domicile :</strong> ${Number(printsQuantity) || 0} photos</p><p>Les tranches non utilisées sont remboursées après vérification.</p>` });
    } catch (emailError) { console.error("E-mail de réservation non envoyé :", emailError); }
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: error.message?.includes("date vient") ? error.message : "La demande n’a pas pu être enregistrée." }, { status: 409 });
  }
}
