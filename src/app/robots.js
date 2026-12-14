export default function robots() {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/"],
        disallow: ["/api/"],
      },
    ],
    sitemap: "https://www.partylens.fr/sitemap.xml",
    host: "https://www.partylens.fr",
  };
}
