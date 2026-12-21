"use client";

import { usePathname } from "next/navigation";
import { useThemeMode } from "@/hooks/useThemeMode";
import Link from "next/link";
import LyjyAd from "@/components/LyjyAd";
import CookieConsent from "@/components/CookieConsent";
import DialogLayer from "@/components/DialogLayer";

export default function SiteChrome({ children }) {
  const pathname = usePathname() || "/";
  const [darkMode, setDarkMode] = useThemeMode();
  const isPhotobooth = pathname.startsWith("/photobooth/") || pathname.endsWith("/live");
  const isBlindTest = pathname === "/blind-test" || pathname.startsWith("/buzzlive");
  const needsSwitch = ["/agenda", "/admin/photobooth", "/location-photobooth", "/super-admin/email"].includes(pathname) || pathname.startsWith("/super-admin/clients/");
  const isSuperAdmin = pathname.startsWith("/super-admin");

  return (
    <div className={isBlindTest ? "h-full antialiased blind-test-theme" : "h-full antialiased"}>
      {!isPhotobooth && !isBlindTest && (
        <div className="bg-blobs" aria-hidden="true">
          <div className="blob blob-pink" />
          <div className="blob blob-purple" />
          <div className="blob blob-blue" />
        </div>
      )}
      <DialogLayer darkMode={isBlindTest || darkMode} />
      <div className="relative z-10 flex min-h-full min-w-0 flex-col">
        {!isBlindTest && needsSwitch && <div className="flex justify-end px-5 pt-4">
          <button type="button" className="rounded-full border border-white/20 bg-white/5 px-4 py-2 text-sm font-bold" onClick={() => setDarkMode(!darkMode)}>
            {darkMode ? '☀ Mode clair' : '☾ Mode sombre'}
          </button>
        </div>}
        {children}
      </div>
      {!isPhotobooth && !isBlindTest && (
        <>
          <footer className="relative z-10 mt-auto w-full border-t border-white/5 bg-transparent py-8 text-center">
            {!isSuperAdmin && !pathname.startsWith("/admin") && pathname !== "/agenda" && <LyjyAd />}
            <div className="mb-4">
              <p className="text-xs font-bold uppercase tracking-widest text-gray-500">
                PartyLens — animations photo et photobooth autour de Fégréac
              </p>
            </div>
            <nav aria-label="Informations légales" className="flex flex-wrap justify-center gap-x-4 gap-y-2">
              <Link href="/location-photobooth" className="text-xs font-bold text-gray-400 hover:underline">Location photobooth</Link>
              <Link href="/avis" className="text-xs font-bold text-gray-400 hover:underline">Avis clients</Link>
              <Link href="/contact" className="text-xs font-bold text-gray-400 hover:underline">Contact</Link>
              <Link href="/legal" className="text-xs font-bold text-gray-400 hover:underline">CGU, CGV et mentions légales</Link>
            </nav>
            <div className="mt-2 text-xs text-gray-500">SIRET : 10456039600012</div>
          </footer>
          {!isSuperAdmin && !pathname.startsWith('/admin') && !['/agenda', '/contact', '/location-photobooth', '/avis', '/login', '/register'].includes(pathname) && <Link
            href="/contact"
            aria-label="Contacter PartyLens"
            className="contact-floating fixed bottom-6 left-6 z-[9999] flex w-fit items-center gap-2 rounded-full border border-[#D080A0]/60 bg-[#D080A0]/12 px-6 py-3 text-xs font-black uppercase tracking-widest text-[#F0A0C0] shadow-[0_0_24px_rgba(208,128,160,0.28)] backdrop-blur-md transition-all hover:scale-105 hover:bg-[#D080A0]/25 md:left-auto md:right-6"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" /></svg>
            Contact
          </Link>}
        </>
      )}
      <CookieConsent />
    </div>
  );
}
