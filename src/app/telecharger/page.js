import Link from 'next/link';
import { ArrowLeft, Smartphone } from 'lucide-react';
import { AndroidDownloadButton } from '@/components/AndroidDownloadButton';
import { pageMetadata } from '@/lib/seoMetadata';

const ANDROID_APK_URL = 'https://github.com/damiendenne/partylens/releases/download/android-v1.0.0-build7/partylens-v29-20261221.apk';

export const metadata = pageMetadata({
  path: '/telecharger',
  title: 'Télécharger PartyLens pour Android',
  description: 'Télécharge l’application officielle PartyLens pour Android et suis les étapes d’installation pour scanner tes invitations et accéder à tes événements.',
  image: '/tutoriel/telecharger.png',
});

export default function DownloadAppPage() {
  return (
    <main className="min-h-screen bg-[#100a15] px-5 py-12 text-white sm:py-20">
      <div className="mx-auto flex w-full max-w-3xl flex-col items-center text-center">
        <Link href="/" className="mb-12 inline-flex items-center gap-2 self-start rounded-full border border-white/15 px-4 py-2 text-sm font-semibold text-white/80 transition hover:bg-white/10">
          <ArrowLeft size={16} /> Retour à PartyLens
        </Link>

        <img src="/logo-partylens.png" alt="PartyLens" className="mb-8 h-auto max-h-32 w-auto max-w-[min(100%,360px)] object-contain" />
        <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-[#D080A0]/35 bg-[#D080A0]/10 px-4 py-2 text-xs font-bold uppercase tracking-[0.18em] text-[#f3a5c2]">
          <Smartphone size={15} /> Application Android
        </div>
        <h1 className="max-w-2xl text-3xl font-black leading-tight sm:text-5xl">Installe PartyLens sur ton téléphone</h1>
        <p className="mt-5 max-w-xl text-base leading-7 text-white/70">
          Télécharge l’application officielle PartyLens pour scanner les invitations et retrouver les outils de tes événements.
        </p>

        <AndroidDownloadButton href={ANDROID_APK_URL} external className="mt-9" />
        <p className="mt-4 text-xs text-white/50">Fichier APK · Android uniquement</p>

        <section className="mt-12 w-full rounded-3xl border border-white/10 bg-white/[0.04] p-6 text-left sm:p-8">
          <h2 className="text-lg font-extrabold">Installation</h2>
          <ol className="mt-4 list-decimal space-y-3 pl-5 text-sm leading-6 text-white/70">
            <li>Télécharge le fichier APK sur ton téléphone Android.</li>
            <li>Ouvre le fichier téléchargé et autorise temporairement l’installation depuis cette source si Android le demande.</li>
            <li>Confirme l’installation, puis ouvre PartyLens.</li>
          </ol>
          <p className="mt-5 text-xs leading-5 text-white/50">Android peut afficher un avertissement pour les applications installées hors Play Store. N’installe que les fichiers téléchargés depuis cette page officielle.</p>
        </section>

        <p className="mt-8 text-sm text-white/55">Tu peux aussi utiliser PartyLens directement depuis ton navigateur, sans installer l’application.</p>
        <Link href="/" className="mt-3 font-bold text-[#f3a5c2] underline underline-offset-4">Ouvrir PartyLens sur le Web</Link>
      </div>
    </main>
  );
}
