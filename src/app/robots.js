export default function robots() {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/"],
        // Keep Cloudflare's email decoding script accessible for rendering.
        disallow: ["/api/", "/cdn-cgi/l/email-protection"],
      },
    ],
    sitemap: "https://www.partylens.fr/sitemap.xml",
    host: "https://www.partylens.fr",
  };
}
