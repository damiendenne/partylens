import { NextResponse } from "next/server";
import { searchAddresses } from "@/lib/addresses";
import { rateLimit } from "@/lib/rateLimit";

const ORIGIN = "Fégréac 44460";

async function geocode(address) {
  const [match] = await searchAddresses(address, 1);
  const coordinates = match?.geometry?.coordinates;
  if (!coordinates) throw new Error("Adresse introuvable. Vérifie la rue, le code postal et la ville.");
  return coordinates;
}

export async function POST(request) {
  const limited = rateLimit(request, "photobooth-distance", 15);
  if (limited) return limited;
  try {
    const { address } = await request.json();
    if (typeof address !== "string" || address.trim().length < 8 || address.length > 300) return NextResponse.json({ error: "Adresse complète invalide." }, { status: 400 });
    const [originLon, originLat] = await geocode(ORIGIN);
    const [destinationLon, destinationLat] = await geocode(address.trim());
    const url = `https://router.project-osrm.org/route/v1/driving/${originLon},${originLat};${destinationLon},${destinationLat}?overview=false&steps=false`;
    const response = await fetch(url, { headers: { Accept: "application/json", "User-Agent": "PartyLens/1.0" }, cache: "no-store" });
    if (!response.ok) throw new Error("Le calcul du trajet est indisponible.");
    const data = await response.json();
    const route = data.routes?.[0];
    if (!route) throw new Error("Aucun trajet routier trouvé pour cette adresse.");
    return NextResponse.json({ minutes: Math.max(1, Math.ceil(route.duration / 60)), distanceMeters: Math.round(route.distance) });
  } catch (error) {
    return NextResponse.json({ error: error.message || "Impossible de calculer le trajet." }, { status: 502 });
  }
}
