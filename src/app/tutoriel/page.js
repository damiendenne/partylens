"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useThemeMode } from "@/hooks/useThemeMode";
import {
  ArrowDown, ArrowLeft, ArrowRight, BookOpen, Check, CircleHelp, ClipboardList,
  ExternalLink, GalleryHorizontalEnd, Headphones, MousePointer2, Music2,
  Palette, Pause, Play, Presentation, QrCode, Settings2, ShieldCheck, Sparkles, UserRound, Users,
  Video, Volume2,
} from "lucide-react";

const chapters = [
  {
    title: "Découvrir PartyLens", short: "Accueil", icon: Sparkles, href: "/", screen: "accueil.png", target: [83, 12], zoom: 1.65,
    eyebrow: "Le point de départ", action: "Explorer les animations",
    heading: "Une soirée, un espace partagé",
    body: "PartyLens rassemble les photos, le photobooth, le livre d’or, les défis et les demandes musicales dans un espace lié à votre événement. Les invités y accèdent avec le QR code, sans créer de compte.",
    details: ["Consultez les fonctions et les tarifs sur l’accueil.", "L’organisateur ou le DJ ouvre son espace avec le bouton de connexion.", "Le forfait choisi détermine les fonctions disponibles pour l’événement."],
  },
  {
    title: "Créer son compte", short: "Inscription", icon: UserRound, href: "/register", screen: "inscription.png", target: [52, 83], zoom: 1.55,
    eyebrow: "Espace organisateur", action: "Créer mon compte",
    heading: "Inscription puis choix du forfait",
    body: "Créez un compte organisateur avec une adresse e-mail accessible. Après validation, sélectionnez la formule qui correspond à votre soirée; le forfait clé USB ajoute l’envoi des souvenirs physiques.",
    details: ["Utilisez une adresse à laquelle vous pouvez recevoir les messages de confirmation.", "Gardez vos identifiants : ils servent à retrouver la régie et la galerie.", "Le test gratuit est distinct des forfaits payants et a des fonctions limitées."],
  },
  {
    title: "Se connecter à son espace", short: "Connexion", icon: ShieldCheck, href: "/login", screen: "connexion.png", target: [51, 72], zoom: 1.6,
    eyebrow: "Espace organisateur", action: "Se connecter",
    heading: "Retrouvez votre espace organisateur",
    body: "Connectez-vous avec l’adresse e-mail de votre compte PartyLens pour accéder à vos événements et aux outils de gestion.",
    details: ["Saisissez l’adresse e-mail de votre compte.", "Entrez le mot de passe associé.", "Après connexion, ouvrez votre espace organisateur."],
  },
  {
    title: "Réserver le photobooth", short: "Location", icon: ClipboardList, href: "/location-photobooth", screen: "location.png", target: [25, 61], zoom: 1.55,
    eyebrow: "Location photobooth", action: "Préparer une réservation",
    heading: "Parcourez les étapes de réservation",
    body: "La page Location présente le photobooth et le parcours de réservation. Consultez les informations, puis avancez dans les étapes pour vérifier les disponibilités et transmettre votre demande.",
    details: ["Lisez les informations et conditions de location.", "Choisissez une date et vérifiez les disponibilités.", "Complétez les informations demandées pour envoyer la réservation."],
  },
  {
    title: "Lire les avis", short: "Avis", icon: Users, href: "/avis", screen: "avis.png", target: [76, 48], zoom: 1.55,
    eyebrow: "Avis clients", action: "Consulter les retours",
    heading: "Découvrez les retours d’expérience",
    body: "La page Avis rassemble les retours publiés et permet de partager votre propre expérience de PartyLens.",
    details: ["Parcourez les avis existants.", "Utilisez le formulaire pour déposer votre retour.", "Décrivez votre expérience clairement et sans données sensibles."],
  },
  {
    title: "Télécharger l’application", short: "Application", icon: ArrowDown, href: "/telecharger", screen: "telecharger.png", target: [50, 48], zoom: 1.5,
    eyebrow: "Application Android", action: "Télécharger PartyLens",
    heading: "Installez PartyLens sur Android",
    body: "La page de téléchargement présente le fichier APK Android et les étapes d’installation. L’application est destinée aux téléphones Android.",
    details: ["Ouvrez la page depuis votre téléphone Android.", "Téléchargez l’APK puis autorisez l’installation si Android le demande.", "L’application n’est pas encore proposée comme installation iOS depuis cette page."],
  },
  {
    title: "Contacter PartyLens", short: "Contact", icon: Headphones, href: "/contact", screen: "contact.png", target: [51, 58], zoom: 1.55,
    eyebrow: "Aide et contact", action: "Envoyer une demande",
    heading: "Besoin d’aide ? Contactez-nous",
    body: "La page Contact permet d’envoyer une demande à l’équipe PartyLens et affiche les moyens de contact disponibles.",
    details: ["Choisissez le sujet qui correspond à votre demande.", "Décrivez le problème et ajoutez les informations utiles.", "N’inscrivez jamais votre mot de passe dans le message."],
  },
  {
    title: "Gérer ses événements", short: "Admin", icon: ClipboardList, href: "/admin", screen: "admin.png", target: [10, 23], zoom: 1.28,
    eyebrow: "Espace organisateur", action: "Ouvrir une soirée",
    heading: "Retrouvez toutes les actions depuis la carte",
    body: "La carte de chaque soirée regroupe l’accès à la régie, la page invité, la galerie, le livre d’or, le fond de diaporama et le photobooth. Les options de la page invité se règlent directement sur cette carte.",
    details: ["Connectez-vous pour ouvrir votre espace admin.", "Choisissez une soirée dans votre liste.", "Utilisez les boutons de sa carte pour ouvrir chaque outil."],
  },
  {
    title: "Partager la page invité", short: "Page invité", icon: Users, href: "/login", cta: "Ouvrir votre propre soirée", screen: "invite.png", target: [50, 37], zoom: 1.45,
    eyebrow: "Côté invités", action: "Choisir une animation",
    heading: "Un seul lien réunit les animations",
    body: "La page invité présente le code DJ et les modules activés par l’organisateur. Les invités y retrouvent les accès aux médias, à la galerie et au livre d’or.",
    details: ["Partagez le QR code ou le lien de votre soirée.", "Les invités ouvrent la page dans leur navigateur.", "Dans cette capture, le nom, le code DJ et les photos sont anonymisés."],
  },
  {
    title: "Ouvrir la galerie", short: "Galerie", icon: GalleryHorizontalEnd, href: "/login", cta: "Ouvrir votre propre soirée", screen: "galerie-invite.png", target: [50, 43], zoom: 1.45,
    eyebrow: "Galerie de la soirée", action: "Parcourir les médias",
    heading: "Les médias partagés apparaissent dans la galerie",
    body: "La galerie est accessible depuis la page invité. Le nom de l’événement y est remplacé par un nom fictif et les photos de cette démonstration sont floutées.",
    details: ["Ouvrez Galerie sur la page invité.", "Touchez une vignette pour afficher la photo en grand.", "Balayez à gauche ou à droite pour changer de photo."],
  },
  {
    title: "Signer le livre d’or", short: "Livre d’or", icon: BookOpen, href: "/login", cta: "Ouvrir votre propre soirée", screen: "livre-or.png", target: [66, 49], zoom: 1.4,
    eyebrow: "Souvenirs de la soirée", action: "Lire les messages",
    heading: "Les messages écrits et vocaux sont réunis",
    body: "Le livre d’or affiche les messages laissés par les invités. Dans les captures de démonstration, le titre est fictif et tout contenu personnel est masqué.",
    details: ["Depuis la page invité, choisissez Livre d’or.", "Les invités peuvent écrire un message ou enregistrer un mémo vocal.", "L’organisateur retrouve les contributions depuis l’espace admin."],
  },
  {
    title: "Lancer le photobooth", short: "Photobooth", icon: Video, href: "/login", cta: "Ouvrir votre propre soirée", screen: "photobooth.png", target: [50, 50], zoom: 1.35,
    eyebrow: "Photobooth invité", action: "Autoriser la caméra",
    heading: "Autorisez la caméra avant la prise de vue",
    body: "Le photobooth utilise la caméra du téléphone ou de l’ordinateur. La capture montre l’écran de demande d’autorisation : après avoir autorisé la caméra dans le navigateur, l’aperçu apparaît.",
    details: ["Ouvrez Photobooth Live depuis la page invité.", "Autorisez l’accès à la caméra quand le navigateur le demande.", "Cadrez, prenez la photo, vérifiez-la puis envoyez-la."],
  },
  {
    title: "Choisir un fond de diaporama", short: "Designs", icon: Palette, href: "/admin", screen: "admin.png", target: [46, 39], zoom: 1.28,
    eyebrow: "Personnalisation", action: "Ouvrir Fond diapo",
    heading: "Choisissez un cadre depuis la carte de soirée",
    body: "Le bouton Fond diapo ouvre le catalogue de cadres. Sélectionnez un design pour l’associer à la soirée. La page catalogue complète est réservée à l’espace organisateur.",
    details: ["Connectez-vous et repérez la carte de la soirée.", "Appuyez sur Fond diapo.", "Choisissez le cadre puis validez pour revenir à la soirée."],
  },
  {
    title: "Afficher le diaporama", short: "Diaporama", icon: Presentation, href: "/admin", screen: "admin.png", target: [15, 56], zoom: 1.28,
    eyebrow: "Projection en direct", action: "Ouvrir Diaporama",
    heading: "Projetez les photos partagées pendant la soirée",
    body: "Depuis la carte, le bouton Diaporama ouvre l’affichage en direct de l’événement. Les photos envoyées défilent à l’écran avec un QR code pour participer.",
    details: ["Ouvrez la carte de la soirée depuis l’espace admin.", "Appuyez sur Diaporama.", "Passez en plein écran sur l’écran de projection de la soirée."],
  },
];

function DemoScreen({ chapter, number }) {
  return (
    <div key={number} className="tutorial-scene relative aspect-[1.15/1] overflow-hidden rounded-[1.4rem] bg-[#eee9ec] shadow-2xl sm:aspect-[1.55/1]" aria-label={`Capture animée de la page ${chapter.title}`}>
      <div className="absolute inset-x-0 top-0 z-20 flex h-9 items-center justify-between border-b border-black/10 bg-white/95 px-3 text-[8px] font-semibold text-[#4c3945] sm:h-11 sm:px-5 sm:text-[10px]">
        <span className="flex items-center gap-1.5"><span className="grid h-5 w-5 place-items-center rounded bg-[#f7e7ef] text-[#a83265]"><Sparkles size={11}/></span>www.partylens.fr</span>
        <span className="rounded-md bg-[#f7e6ee] px-2 py-1 font-bold text-[#9b315e]">{String(number + 1).padStart(2,"0")} / {chapters.length}</span>
      </div>
      <div className="absolute inset-x-0 bottom-0 top-9 overflow-hidden sm:top-11">
        <img key={chapter.screen} src={`/tutoriel/${chapter.screen}`} alt={`Capture réelle du site PartyLens — ${chapter.title}`} className="tutorial-shot absolute left-0 top-0 h-full w-full object-cover object-top" style={{"--shot-scale": chapter.zoom, "--shot-x": `${chapter.target[0]}%`, "--shot-y": `${chapter.target[1]}%`}} />
        <div className="tutorial-target absolute z-10 h-12 w-12 rounded-full border-[3px] border-[#ed1760] shadow-[0_0_0_999px_rgba(13,7,12,.12),0_0_20px_rgba(237,23,96,.8)] sm:h-16 sm:w-16" style={{left:`${chapter.target[0]}%`,top:`${chapter.target[1]}%`}} aria-hidden="true" />
        <div className="tutorial-pointer absolute z-20" style={{left:`${chapter.target[0]}%`,top:`${chapter.target[1]}%`}} aria-hidden="true"><MousePointer2 className="h-8 w-8 fill-white text-[#21131b] drop-shadow-[0_3px_5px_rgba(0,0,0,.7)] sm:h-10 sm:w-10"/><span className="tutorial-click absolute -left-1 -top-1 h-7 w-7 rounded-full border-2 border-[#ed1760] sm:h-9 sm:w-9"/></div>
      </div>
    </div>
  );
}

export default function TutorialPage() {
  const [darkMode] = useThemeMode();
  const [active, setActive] = useState(0);
  const [playing, setPlaying] = useState(true);
  const current = chapters[active];
  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => setActive((value) => (value + 1) % chapters.length), 7200);
    return () => window.clearInterval(timer);
  }, [playing]);
  const change = (index) => { setActive((index + chapters.length) % chapters.length); setPlaying(false); };
  const tone = darkMode ? "bg-[#0d0812] text-white" : "bg-[#fbf6f9] text-[#281722]";
  const card = darkMode ? "border-white/10 bg-[#1a1020]" : "border-[#e7d6df] bg-white";
  return (
    <main className={`min-h-screen px-4 pb-20 pt-6 sm:px-8 sm:pt-10 ${tone}`}>
      <div className="mx-auto max-w-6xl">
        <Link href="/" className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-bold transition hover:-translate-x-1 ${darkMode?"border-white/10 bg-white/5 text-white/80":"border-[#e4d3dc] bg-white text-[#552541]"}`}><ArrowLeft size={17}/> Retour à l’accueil</Link>
        <header className="mx-auto mb-8 mt-8 max-w-3xl text-center sm:mb-12 sm:mt-12">
          <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-[#d5739c]/15 text-[#df83a6]"><BookOpen size={24}/></div>
          <p className="text-xs font-black uppercase tracking-[.28em] text-[#dc82a5]">Le guide PartyLens</p>
          <h1 className="mt-3 text-3xl font-black tracking-tight sm:text-5xl">Le site, de la première visite au dernier souvenir.</h1>
          <p className={`mx-auto mt-4 max-w-2xl text-sm leading-7 sm:text-base ${darkMode?"text-white/65":"text-[#695966]"}`}>Suivez une démonstration animée du parcours organisateur et invité. Cliquez sur un chapitre pour voir le geste, comprendre quoi faire et ouvrir la vraie page concernée.</p>
        </header>

        <section className={`grid gap-5 rounded-[1.8rem] border p-3 shadow-2xl sm:gap-8 sm:p-6 lg:grid-cols-[1.2fr_.8fr] ${card}`} aria-label="Tutoriel animé">
          <div className="min-w-0">
            <DemoScreen key={active} chapter={current} number={active}/>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button onClick={()=>change(active-1)} aria-label="Chapitre précédent" className="grid h-10 w-10 place-items-center rounded-xl border border-white/10 bg-white/5 transition hover:bg-white/10"><ArrowLeft size={17}/></button>
                <button onClick={()=>setPlaying((value)=>!value)} aria-label={playing?"Mettre en pause":"Lire la démonstration"} className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#d5739c] px-4 text-sm font-black text-[#291522] transition hover:brightness-110">{playing?<Pause size={16}/>:<Play size={16}/>} {playing?"Pause":"Lire"}</button>
                <button onClick={()=>change(active+1)} aria-label="Chapitre suivant" className="grid h-10 w-10 place-items-center rounded-xl border border-white/10 bg-white/5 transition hover:bg-white/10"><ArrowRight size={17}/></button>
              </div>
              <span className={`text-xs font-bold ${darkMode?"text-white/50":"text-[#786673]"}`}>Chapitre {active+1} sur {chapters.length}</span>
            </div>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-[#dd80a4] transition-[width] duration-500" style={{width:`${((active+1)/chapters.length)*100}%`}}/></div>
          </div>
          <div className="flex flex-col justify-center px-1 pb-2 sm:px-3">
            <div className="mb-3 inline-flex w-fit items-center gap-2 rounded-full bg-[#d5739c]/15 px-3 py-1.5 text-[10px] font-black uppercase tracking-wider text-[#e18bab]"><current.icon size={14}/>{current.eyebrow}</div>
            <h2 className="text-2xl font-black leading-tight sm:text-3xl">{current.title}</h2>
            <p className={`mt-4 text-sm leading-7 ${darkMode?"text-white/70":"text-[#655462]"}`}>{current.body}</p>
            <ol className="mt-5 space-y-3">{current.details.map((item,index)=><li key={item} className="flex gap-3 text-sm leading-6"><span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#d5739c]/15 text-[10px] font-black text-[#dd83a5]">{index+1}</span><span className={darkMode?"text-white/80":"text-[#453441]"}>{item}</span></li>)}</ol>
            <Link href={current.href} className="mt-6 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#d5739c] px-5 py-3 text-sm font-black text-[#281320] shadow-lg shadow-[#d5739c]/15 transition hover:-translate-y-0.5 hover:brightness-110 sm:w-fit">{current.cta || `Ouvrir ${current.short.toLowerCase()} sur PartyLens`} <ExternalLink size={15}/></Link>
          </div>
        </section>

        <nav className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6" aria-label="Chapitres du tutoriel">{chapters.map((chapter,index)=>{const Icon=chapter.icon;return <button key={chapter.short} onClick={()=>change(index)} aria-current={active===index?"step":undefined} className={`group flex min-h-16 items-center gap-2 rounded-xl border px-3 py-2 text-left transition hover:-translate-y-0.5 ${active===index?"border-[#df85a8] bg-[#d5739c] text-[#281320] shadow-lg shadow-[#d5739c]/10":darkMode?"border-white/10 bg-white/[.03] text-white/70 hover:border-white/20":"border-[#e6d6de] bg-white text-[#584554] hover:border-[#d5739c]"}`}><span className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${active===index?"bg-black/10":"bg-[#d5739c]/12 text-[#d5739c]"}`}><Icon size={16}/></span><span className="min-w-0"><span className="block text-[9px] font-black opacity-65">ÉTAPE {String(index+1).padStart(2,"0")}</span><span className="block truncate text-xs font-extrabold">{chapter.short}</span></span></button>;})}</nav>

        <section className="mt-12 grid gap-4 md:grid-cols-3" aria-label="Repères utiles">
          {[{icon:Users,title:"Pour vos invités",text:"Envoyez le QR code de la soirée. Ils ouvrent le lien dans leur navigateur, sans installer l’application.",href:"/"},{icon:Music2,title:"Pour le DJ",text:"L’organisateur transmet le code DJ de la soirée. Le DJ le saisit depuis l’accès à la régie.",href:"/login"},{icon:ArrowDown,title:"Après l’événement",text:"Retrouvez les photos et les messages dans la galerie liée à la carte de la soirée.",href:"/login"}].map((item)=><article key={item.title} className={`rounded-2xl border p-5 ${card}`}><item.icon className="mb-3 text-[#d5739c]" size={21}/><h3 className="font-black">{item.title}</h3><p className={`mt-2 text-sm leading-6 ${darkMode?"text-white/60":"text-[#6c5a67]"}`}>{item.text}</p><Link className="mt-4 inline-flex items-center gap-1 text-xs font-black text-[#d5739c] hover:underline" href={item.href}>Aller au site <ArrowRight size={13}/></Link></article>)}
        </section>
        <p className={`mt-10 text-center text-xs ${darkMode?"text-white/35":"text-[#927f8b]"}`}>Les écrans animés illustrent les actions et les parcours du site; vos soirées, options et contenus restent personnels.</p>
      </div>
      <style jsx global>{`@keyframes tutorial-camera{0%,100%{transform:scale(1);filter:saturate(.95)}22%{transform:scale(1.08);filter:saturate(1.05)}62%{transform:scale(var(--shot-scale));filter:saturate(1.08)}78%{transform:scale(calc(var(--shot-scale) * 1.035));filter:saturate(1.08)}}@keyframes tutorial-pointer{0%{opacity:0;transform:translate(-120px,85px) scale(.75)}19%{opacity:1;transform:translate(-120px,85px) scale(1)}42%{opacity:1;transform:translate(0,0) scale(1)}48%{opacity:1;transform:translate(0,0) scale(.82)}56%,100%{opacity:0;transform:translate(0,0) scale(.92)}}@keyframes tutorial-ring{0%,40%{opacity:.3;transform:translate(-50%,-50%) scale(.55)}55%{opacity:1;transform:translate(-50%,-50%) scale(1.4)}75%,100%{opacity:0;transform:translate(-50%,-50%) scale(1.7)}}.tutorial-shot{object-position:top center;transform-origin:var(--shot-x) var(--shot-y);animation:tutorial-camera 7.2s cubic-bezier(.42,0,.2,1) infinite}.tutorial-target{transform:translate(-50%,-50%);animation:tutorial-ring 2.8s 1.4s ease-out infinite}.tutorial-pointer{transform:translate(-50%,-50%);animation:tutorial-pointer 7.2s ease-in-out infinite}.tutorial-click{animation:tutorial-ring 2.8s 1.4s ease-out infinite}@media(prefers-reduced-motion:reduce){.tutorial-shot,.tutorial-target,.tutorial-pointer,.tutorial-click{animation:none!important}.tutorial-pointer{opacity:1}}`}</style>
    </main>
  );
}
