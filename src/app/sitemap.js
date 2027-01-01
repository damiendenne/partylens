export default function sitemap() {
  const base = "https://www.partylens.fr";
  const pages = [
    { path: "/", priority: 1, changeFrequency: "weekly", images: [`${base}/photobooth-location-1.jpg`] },
    { path: "/location-photobooth", priority: 0.9, changeFrequency: "weekly", images: [`${base}/photobooth-location-1.jpg`, `${base}/photobooth-location-2.jpg`] },
    { path: "/buzzlive", priority: 0.7, changeFrequency: "monthly" },
    { path: "/tutoriel", priority: 0.7, changeFrequency: "monthly" },
    { path: "/telecharger", priority: 0.7, changeFrequency: "monthly" },
    { path: "/avis", priority: 0.6, changeFrequency: "monthly" },
    { path: "/contact", priority: 0.5, changeFrequency: "yearly" },
    { path: "/cgv", priority: 0.3, changeFrequency: "yearly" },
    { path: "/cgu", priority: 0.3, changeFrequency: "yearly" },
    { path: "/mentions-legales", priority: 0.2, changeFrequency: "yearly" },
  ];

  return pages.map(({ path, ...page }) => ({
    url: `${base}${path}`,
    lastModified: new Date(),
    ...page,
  }));
}
