const SITE = "https://www.partylens.fr";

export function pageMetadata({ title, description, path, image = "/photobooth-location-1.jpg" }) {
  const url = `${SITE}${path}`;
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      locale: "fr_FR",
      siteName: "PartyLens",
      url,
      title,
      description,
      images: [{ url: image, alt: `${title} — PartyLens` }],
    },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}
