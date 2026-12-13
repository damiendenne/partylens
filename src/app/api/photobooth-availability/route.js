import { admin, adminDb } from "@/lib/firebaseAdmin";
import { isAdminUser, requireUser, unauthorized } from "@/lib/apiAuth";

export async function POST(request) {
  const user = await requireUser(request);
  if (!isAdminUser(user)) return unauthorized();
  try {
    const { date, label, type = "unavailable", booking } = await request.json();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date || "")) return Response.json({ error: "Date invalide." }, { status: 400 });
    const ref = adminDb.collection("photoboothAvailability").doc(date);
    if (type === "rental") {
      if (!booking?.name?.trim() || !booking?.email?.trim() || !booking?.phone?.trim() || !booking?.address?.trim()) {
        return Response.json({ error: "Pour une location, renseigne le nom, l’e-mail, le téléphone et l’adresse." }, { status: 400 });
      }
      const reservationRef = adminDb.collection("photoboothReservations").doc();
      await adminDb.runTransaction(async (transaction) => {
        const latest = await transaction.get(ref);
        const linkedReservationId = latest.exists ? latest.data()?.reservationId : null;
        const linkedReservationRef = linkedReservationId ? adminDb.collection("photoboothReservations").doc(linkedReservationId) : null;
        const linkedReservation = linkedReservationRef ? await transaction.get(linkedReservationRef) : null;
        const activeLinkedReservation = linkedReservation?.exists && ["pending", "confirmed"].includes(linkedReservation.data()?.status);
        if (activeLinkedReservation) throw new Error("Cette date contient déjà une réservation active.");
        transaction.set(ref, { date, status: "reserved", label: `Réservé — ${booking.name.trim()}`, reservationId: reservationRef.id, manual: true, updatedAt: admin.firestore.FieldValue.serverTimestamp() });
        transaction.set(reservationRef, {
          date, name: booking.name.trim().slice(0, 120), email: booking.email.trim().toLowerCase().slice(0, 254), phone: booking.phone.trim().slice(0, 40), address: booking.address.trim().slice(0, 300),
          deliveryTime: booking.deliveryTime || "10:00", pickupTime: booking.pickupTime || booking.deliveryTime || "10:00", projector: Boolean(booking.projector), printsQuantity: Number(booking.printsQuantity) || 0,
          routeMinutes: Number(booking.routeMinutes) || 0, distanceMeters: 0, deliveryFee: Number(booking.deliveryFee) || 15, rentalPrice: 159, paymentStatus: booking.paymentStatus === "paid" ? "paid" : "unpaid", status: "confirmed", manual: true, createdAt: admin.firestore.FieldValue.serverTimestamp()
        });
      });
      return Response.json({ success: true, type: "rental" });
    }
    await adminDb.runTransaction(async (transaction) => {
      const latest = await transaction.get(ref);
      const linkedReservationId = latest.exists ? latest.data()?.reservationId : null;
      const linkedReservationRef = linkedReservationId ? adminDb.collection("photoboothReservations").doc(linkedReservationId) : null;
      const linkedReservation = linkedReservationRef ? await transaction.get(linkedReservationRef) : null;
      if (linkedReservation?.exists && ["pending", "confirmed"].includes(linkedReservation.data()?.status)) {
        throw new Error("Cette date contient déjà une réservation active.");
      }
      // Replace the whole stale availability record so an obsolete reservationId
      // cannot keep blocking this date.
      transaction.set(ref, { date, status: "reserved", label: String(label || "Indisponible").slice(0, 120), manual: true, updatedAt: admin.firestore.FieldValue.serverTimestamp() });
    });
    return Response.json({ success: true });
  } catch (error) {
    console.error("Blocage photobooth impossible :", error);
    if (error.message?.includes("réservation active")) return Response.json({ error: error.message }, { status: 409 });
    return Response.json({ error: "Le blocage n’a pas pu être enregistré." }, { status: 500 });
  }
}

export async function DELETE(request) {
  const user = await requireUser(request);
  if (!isAdminUser(user)) return unauthorized();
  try {
    const { date } = await request.json();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date || "")) return Response.json({ error: "Date invalide." }, { status: 400 });
    const ref = adminDb.collection("photoboothAvailability").doc(date);
    await adminDb.runTransaction(async (transaction) => {
      const existing = await transaction.get(ref);
      if (!existing.exists) return;
      const availability = existing.data();
      if (availability?.reservationId) {
        const reservationRef = adminDb.collection("photoboothReservations").doc(availability.reservationId);
        const reservationSnap = await transaction.get(reservationRef);
        if (!reservationSnap.exists || !reservationSnap.data()?.manual) {
          throw new Error("Cette date appartient à une réservation client. Annule-la depuis sa fiche pour libérer la date.");
        }
        transaction.delete(reservationRef);
      }
      transaction.delete(ref);
    });
    return Response.json({ success: true });
  } catch (error) {
    console.error("Libération photobooth impossible :", error);
    if (error.message?.includes("réservation client")) return Response.json({ error: error.message }, { status: 409 });
    return Response.json({ error: "La date n’a pas pu être libérée." }, { status: 500 });
  }
}
