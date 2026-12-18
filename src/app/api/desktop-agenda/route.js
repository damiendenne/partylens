import { adminDb } from "@/lib/firebaseAdmin";
import { isAdminUser, requireUser, unauthorized } from "@/lib/apiAuth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function serialize(value) {
  if (value === null || value === undefined) return value ?? null;
  if (typeof value?.toDate === "function") return value.toDate().toISOString();
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(serialize);
  if (typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, serialize(item)]));
  return value;
}

export async function GET(request) {
  const user = await requireUser(request);
  if (!isAdminUser(user)) return unauthorized();

  try {
    const [availabilitySnapshot, reservationsSnapshot] = await Promise.all([
      adminDb.collection("photoboothAvailability").get(),
      adminDb.collection("photoboothReservations").get(),
    ]);
    const availability = availabilitySnapshot.docs.map((item) => ({ id: item.id, ...serialize(item.data()) }));
    const reservations = reservationsSnapshot.docs.map((item) => ({ id: item.id, ...serialize(item.data()) }));
    return Response.json({ availability, reservations }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Lecture de l’agenda bureau impossible :", error);
    return Response.json({ error: "Impossible de charger les données de l’agenda." }, { status: 503 });
  }
}
