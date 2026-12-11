import { adminDb } from "@/lib/firebaseAdmin";
import { isAdminUser, requireUser, unauthorized } from "@/lib/apiAuth";

export async function POST(request) {
  const user = await requireUser(request);
  if (!isAdminUser(user)) return unauthorized();
  try {
    const { date, label } = await request.json();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date || "")) return Response.json({ error: "Date invalide." }, { status: 400 });
    const ref = adminDb.collection("photoboothAvailability").doc(date);
    const existing = await ref.get();
    if (existing.exists && existing.data()?.reservationId) return Response.json({ error: "Cette date contient déjà une réservation." }, { status: 409 });
    await ref.set({ date, status: "reserved", label: String(label || "Indisponible").slice(0, 120), manual: true }, { merge: true });
    return Response.json({ success: true });
  } catch (error) {
    console.error("Blocage photobooth impossible :", error);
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
    const existing = await ref.get();
    if (existing.exists && existing.data()?.reservationId) return Response.json({ error: "Cette date appartient à une réservation et ne peut pas être libérée ici." }, { status: 409 });
    await ref.delete();
    return Response.json({ success: true });
  } catch (error) {
    console.error("Libération photobooth impossible :", error);
    return Response.json({ error: "La date n’a pas pu être libérée." }, { status: 500 });
  }
}
