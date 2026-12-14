export default function robots() {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/"],
        disallow: ["/api/"],
      },
    ],
    sitemap: "https://partylens.fr/sitemap.xml",
    host: "https://partylens.fr",
  };
}
