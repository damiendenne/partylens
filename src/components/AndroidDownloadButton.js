import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

function GoogleMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 48 48" className="h-8 w-8 shrink-0">
      <path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11c-.5 2.5-2 4.7-4.2 6.1l6.7 5.2c3.9-3.6 6.1-8.8 6.1-15Z" />
      <path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.8l-6.7-5.2c-1.8 1.2-4.1 2-6.8 2-5.2 0-9.6-3.5-11.2-8.2l-7 5.4C9.2 39.6 16.1 44 24 44Z" />
      <path fill="#FBBC05" d="M12.8 27.8a12 12 0 0 1 0-7.6l-7-5.4a20.2 20.2 0 0 0 0 18.4l7-5.4Z" />
      <path fill="#EA4335" d="M24 12c3 0 5.7 1 7.8 3.1l5.8-5.8C34.1 6 29.5 4 24 4 16.1 4 9.2 8.4 5.8 14.8l7 5.4C14.4 15.5 18.8 12 24 12Z" />
    </svg>
  );
}

function PlayStoreMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 48 48" className="h-8 w-8 shrink-0">
      <path fill="#00D7FE" d="M8 4.8c-.6.7-1 1.7-1 2.9v32.6c0 1.2.4 2.2 1 2.9L26 24 8 4.8Z" />
      <path fill="#00F076" d="m8 4.8 22 13 7.2-4.2L12.1 3.4C10.5 2.5 9 3.1 8 4.8Z" />
      <path fill="#FFCE00" d="m30 30.2-22 13c1 1.7 2.5 2.3 4.1 1.4l25.1-14.2-7.2-4.2-7 4Z" />
      <path fill="#FF3A44" d="m40.8 21.1-3.6-2-7.2 4.2 7.2 4.2 3.6-2c2.4-1.4 2.4-3 0-4.4Z" />
    </svg>
  );
}

export function AndroidDownloadButton({ href, external = false, darkMode = true, className = '' }) {
  const classes = `group inline-flex min-h-[88px] w-full max-w-[560px] items-center gap-4 rounded-2xl border px-5 py-4 text-left shadow-xl transition hover:-translate-y-0.5 hover:shadow-2xl focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-[#D080A0] sm:px-7 ${
    darkMode
      ? 'border-[#f3a5c2]/60 bg-[#e88caf] text-[#24121d] shadow-[#e88caf]/20 hover:brightness-105'
      : 'border-[#b4537b]/30 bg-white text-[#24121d] shadow-[#a43e70]/20 hover:bg-[#fff7fb]'
  } ${className}`;

  const content = (
    <>
      <span className="flex shrink-0 items-center gap-1.5 rounded-xl bg-white px-2.5 py-2 shadow-sm">
        <GoogleMark />
        <PlayStoreMark />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-base font-black leading-tight sm:text-lg">Télécharger PartyLens sur Android</span>
        <span className="mt-1 block text-xs font-semibold opacity-75">APK officiel · installation Android</span>
      </span>
      <ArrowRight aria-hidden="true" size={22} className="shrink-0 transition-transform group-hover:translate-x-1" />
    </>
  );

  return external ? (
    <a href={href} className={classes} aria-label="Télécharger l’APK officiel PartyLens pour Android">
      {content}
    </a>
  ) : (
    <Link href={href} className={classes} aria-label="Ouvrir la page de téléchargement PartyLens Android">
      {content}
    </Link>
  );
}
