import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const revalidate = 0;

let cachedResolvedPlaceId = null;

async function resolvePartyLensPlaceId(apiKey) {
  if (cachedResolvedPlaceId) return cachedResolvedPlaceId;

  const response = await fetch("https://places.googleapis.com/v1/places:searchText", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": apiKey,
      "X-Goog-FieldMask": "places.id",
    },
    body: JSON.stringify({
      textQuery: "PartyLens",
      languageCode: "fr",
      regionCode: "FR",
      maxResultCount: 1,
      locationBias: {
        circle: {
          center: { latitude: 47.5796182, longitude: -2.0704172 },
          radius: 5000,
        },
      },
    }),
    cache: "no-store",
  });

  if (!response.ok) {
    console.error("Google Places search error:", response.status, await response.text());
    throw new Error("Unable to resolve the PartyLens Google profile.");
  }

  const result = await response.json();
  cachedResolvedPlaceId = result.places?.[0]?.id || null;
  if (!cachedResolvedPlaceId) throw new Error("PartyLens was not found in Google Places.");
  return cachedResolvedPlaceId;
}

export async function GET() {
  const apiKey = process.env.GOOGLE_MAPS_API_KEY;

  if (!apiKey) {
    return NextResponse.json({ configured: false }, { headers: { "Cache-Control": "no-store" } });
  }

  try {
    const placeId = process.env.GOOGLE_PLACE_ID || await resolvePartyLensPlaceId(apiKey);
    const response = await fetch(`https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}`, {
      headers: {
        "X-Goog-Api-Key": apiKey,
        "X-Goog-FieldMask": "displayName,rating,userRatingCount,reviews,googleMapsUri",
        "Accept-Language": "fr",
      },
      cache: "no-store",
    });

    if (!response.ok) {
      console.error("Google Places API error:", response.status, await response.text());
      return NextResponse.json({ configured: true, error: "unavailable" }, { status: 502, headers: { "Cache-Control": "no-store" } });
    }

    const place = await response.json();
    return NextResponse.json({
      configured: true,
      name: place.displayName?.text || "PartyLens",
      rating: place.rating ?? null,
      reviewCount: place.userRatingCount ?? 0,
      googleMapsUri: place.googleMapsUri || "https://g.page/r/Cb87GtRdn0tqEBM",
      reviews: (place.reviews || []).map((review) => ({
        rating: review.rating ?? 0,
        text: review.text?.text || "",
        relativeTime: review.relativePublishTimeDescription || "",
        authorName: review.authorAttribution?.displayName || "Client Google",
        authorUri: review.authorAttribution?.uri || "",
      })),
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Google Places API request failed:", error);
    return NextResponse.json({ configured: true, error: "unavailable" }, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}
