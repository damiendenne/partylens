"use client";
import { useThemeMode } from "@/hooks/useThemeMode";
import { useState, useEffect } from 'react';
import { Logo } from '@/components/logo';
import Link from 'next/link';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { GoogleReviewsSection } from '@/components/GoogleReviewsSection';
import { Camera, Music, Check, ArrowRight, Sparkles, MessageSquareText, LayoutGrid, ShieldCheck, Zap, Sun, Moon, Mic, QrCode, Download, Smartphone, Disc, Image as ImageIcon, UserPlus, Sliders } from 'lucide-react';

export default function HomePage() {
  const [darkMode, setDarkMode] = useThemeMode();
  const [activeStep, setActiveStep] = useState(0);
  const [authReady, setAuthReady] = useState(false);
  const [signedInUser, setSignedInUser] = useState(null);

  useEffect(() => onAuthStateChanged(auth, (user) => {
    setSignedInUser(user && !user.isAnonymous ? user : null);
    setAuthReady(true);
  }), []);

  // Auto-défilement du tutoriel toutes les 6 secondes (sur 8 étapes)
  useEffect(() => {
    const interval = setInterval(() => {
      setActiveStep((prev) => (prev + 1) % 8);
    }, 6000);
    return () => clearInterval(interval);
  }, []);

  const plans = [
    {
      name: "FORFAIT UNIQUE",
      price: "9.99€",
      period: "/ SOIRÉE UNIQUE",
      desc: "Idéal pour profiter pleinement de votre événement.",
      features: [
        "ACCÈS COMPTE RÉGIE",
        "PHOTOS ILLIMITÉES",
        "ALBUM DISPO EN TÉLÉCHARGEMENT",
        "LIVE PHOTO VIA VIDÉOPROJECTEUR AVEC FOND GRATUIT (VIDÉOPROJECTEUR NON INCLUS)",
        "LIVRE D'OR NUMÉRIQUE VOCAL ET RETRANSCRIT TÉLÉCHARGEABLE",
        "PHOTOBOOTH VIA SMARTPHONE OU TABLETTE AVEC CADRE GRATUIT AU CHOIX (SMARTPHONE ET TABLETTE NON INCLUS)",
        "DÉFI PHOTO CHALLENGE (MODE DÉFIS DÉCALÉS)",
        "ENVOI DE CHOIX DE MUSIQUE POUR LE DJ",
      ],
      isUsb: false,
      href: "/register?plan=unique"
    },
    {
      name: "FORFAIT CLÉ USB",
      price: "24.99€",
      period: "/ ÉVÉNEMENT",
      desc: "L'expérience complète avec souvenir physique.",
      features: [
        "TOUT LE FORFAIT À 9.99€ INCLUS",
        "UNE CLÉ USB AVEC TOUS LES SOUVENIRS PHOTO ET LIVRE D'OR, ENVOYÉE À DOMICILE OU EN POINT RELAIS LE PLUS PROCHE (FRAIS DE LIVRAISON OFFERTS)",
      ],
      isUsb: true,
      href: "/register?plan=pro"
    }
  ];

  // Tutoriel détaillé en 8 étapes (de la découverte à la clé USB)
  const tutorialSteps = [
    {
      step: "01",
      title: "1. Découverte de la plateforme",
      subtitle: "Page d'accueil & Exploration",
      desc: "Arrivez sur la page d'accueil de PartyLens, découvrez les fonctionnalités clés, consultez les tarifs transparents et testez le mode clair/sombre selon vos préférences, vous pouvez vous connecté ou vous inscrire simplement en choisissant votre forfait avec ou sans clé usb.",
      icon: <Sparkles className="w-5 h-5 text-[#D080A0]" />,
      image: "/tuto-etape1.png",
      badge: "Étape 1 : Découverte"
    },
    {
      step: "02",
      title: "2. Inscription & Choix du forfait",
      subtitle: "Création de compte sécurisée",
      desc: "Sélectionnez votre formule (Forfait Unique à 9.99€ ou Forfait Clé USB à 24.99€) puis créez votre compte organisateur en quelques secondes.",
      icon: <UserPlus className="w-5 h-5 text-[#D080A0]" />,
      image: "/tuto-etape2.png",
      badge: "Étape 2 : Inscription"
    },
    {
      step: "03",
      title: "3. Création de votre événement",
      subtitle: "Tableau de bord régie",
      desc: "Nommez votre soirée, indiquez la date, le lieu et configurez votre espace événementiel depuis votre tableau de bord régie dédié.",
      icon: <Sliders className="w-5 h-5 text-[#D080A0]" />,
      image: "/tuto-etape3.png",
      badge: "Étape 3 : Configuration"
    },
    {
      step: "04",
      title: "4. Personnalisation des cadres & thèmes",
      subtitle: "Design unique pour vos photos",
      desc: "Choisissez parmi nos cadres de photobooth ou/et fond de diaporama aux couleurs de votre mariage ou anniversaire.",
      icon: <LayoutGrid className="w-5 h-5 text-[#D080A0]" />,
      image: "/tuto-etape4.png",
      badge: "Étape 4 : Personnalisation"
    },
    {
      step: "05",
      title: "5. Génération du QR Code & lien",
      subtitle: "Prêt à être imprimé",
      desc: "Téléchargez votre QR code unique et votre lien d'accès sécurisé à disposer sur les tables, les menus ou le bar de la salle.",
      icon: <QrCode className="w-5 h-5 text-[#D080A0]" />,
      image: "/tuto-etape5.png",
      badge: "Étape 5 : Diffusion"
    },
    {
      step: "06",
      title: "6. Connexion instantanée des invités",
      subtitle: "Zéro application à télécharger",
      desc: "Vos invités flashent simplement le QR code avec l'appareil photo de leur smartphone pour entrer directement dans l'album de la soirée.",
      icon: <Smartphone className="w-5 h-5 text-[#D080A0]" />,
      image: "/tuto-etape6.png",
      badge: "Étape 6 : Connexion invités"
    },
    {
      step: "07",
      title: "7. Animation live de la soirée",
      subtitle: "Photos, Voix, Défis & Musique",
      desc: "Partagez des photos illimitées, laissez des messages vocaux sur le livre d'or retranscrit, relevez des défis et suggérez des titres au DJ en direct.",
      icon: <Mic className="w-5 h-5 text-[#D080A0]" />,
      image: "/tuto-etape7.png",
      badge: "Étape 7 : Soirée en direct"
    },
    {
      step: "08",
      title: "8. Récupération des souvenirs",
      subtitle: "Galerie HD & Clé USB souvenir",
      desc: "Diffusez le diaporama live sur vidéoprojecteur, téléchargez l'intégralité des fichiers en HD ou recevez votre clé USB à la maison si tu l'a acheté sur ton.",
      icon: <Download className="w-5 h-5 text-[#D080A0]" />,
      image: "/tuto-etape8.png",
      badge: "Étape 8 : Souvenirs finaux"
    }
  ];

  return (
    <main className={`min-h-screen flex flex-col items-center px-6 py-16 font-sans relative transition-colors duration-300 ${
      darkMode 
        ? 'bg-[#0f071e] text-slate-100 selection:bg-[#D080A0] selection:text-white' 
        : 'bg-[#f4f4f6] text-slate-900 selection:bg-[#D080A0] selection:text-white'
    }`}>
      
      {/* BOUTON SWITCH MODE CLAIR / SOMBRE (FIXÉ EN HAUT À DROITE) */}
      <button 
        onClick={() => {
          const next = !darkMode;
          setDarkMode(next);
        }}
        className={`absolute top-6 right-6 z-50 flex items-center gap-2 px-4 py-2 rounded-full text-xs font-bold transition-all shadow-md border ${
          darkMode 
            ? 'bg-white/10 text-[#D080A0] border-white/20 hover:bg-white/20' 
            : 'bg-[#eaeaea] text-slate-700 border-slate-300 hover:bg-[#dedede]'
        }`}
        aria-label="Changer le mode d'affichage"
      >
        {darkMode ? <Sun size={15} /> : <Moon size={15} />}
        <span>{darkMode ? "Mode Clair" : "Mode Sombre"}</span>
      </button>

      {/* BACKGROUND EFFECTS */}
      <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
        {darkMode ? (
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[1000px] h-[450px] bg-gradient-to-b from-[#D080A0] via-[#D080A0] to-transparent rounded-full blur-[120px]"></div>
        ) : (
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[1000px] h-[450px] bg-gradient-to-b from-[#D080A0] via-[#D080A0] to-transparent rounded-full blur-[100px]"></div>
        )}
      </div>

      <div className="relative z-10 w-full max-w-5xl flex flex-col items-center">
        
        {/* LOGO */}
        <Logo className="mb-14" classNameLogo="w-50" classNameText="text-8xl mt-24"/>

        <h1 className={`mb-5 max-w-4xl text-center text-3xl font-black uppercase leading-tight md:text-5xl ${darkMode ? 'text-white' : 'text-slate-900'}`}>
          Photobooth et animations photo pour mariage, anniversaire et soirée
        </h1>
        
        {/* SLOGAN */}
        <p className={`text-lg md:text-xl mb-10 max-w-xl text-center font-semibold leading-relaxed ${darkMode ? 'text-slate-200' : 'text-slate-800'}`}>
          L'interactivité ultime de votre événement. Zéro application à télécharger pour vos invités.
        </p>

        {/* DOUBLE APPEL À L'ACTION (CTA) */}
        <div className="w-full max-w-2xl flex flex-col sm:flex-row gap-4 mb-8">
          {authReady && !signedInUser && (
            <>
              <Link href="/register?demo=true" className="flex-1 bg-gradient-to-r from-[#D080A0] to-[#D080A0] text-white py-5 px-6 rounded-xl font-bold tracking-wide text-base shadow-lg shadow-[#D080A0]/20 hover:brightness-105 active:scale-[0.98] transition-all flex items-center justify-center gap-2">
                <Sparkles size={20} /> Créer un test gratuit
              </Link>
              <Link href="/register" className={`flex-1 py-5 px-6 rounded-xl font-bold tracking-wide text-base transition-all flex items-center justify-center gap-2 shadow-sm ${
                darkMode
                  ? 'bg-[#D080A0] text-[#D080A0] border border-[#D080A0] hover:bg-[#D080A0]'
                  : 'bg-[#D080A0] text-[#D080A0] border border-[#D080A0] hover:bg-[#D080A0]'
              }`}>
                Inscription <ArrowRight size={20} />
              </Link>
            </>
          )}
          {authReady ? (
            <Link href={signedInUser ? '/admin' : '/login'} className="flex-1 py-5 px-6 rounded-xl bg-[#D080A0] text-white border border-[#D080A0] font-bold tracking-wide text-base transition-all flex items-center justify-center gap-2 shadow-lg shadow-[#D080A0]/30 hover:brightness-110 hover:shadow-xl hover:shadow-[#D080A0]/40 active:scale-[0.98]">
              {signedInUser ? 'Mon espace (connecté)' : 'Espace Organisateur / DJ'} <ArrowRight size={20} />
            </Link>
          ) : (
            <div aria-live="polite" className={`flex-1 py-5 px-6 rounded-xl text-center text-sm font-semibold ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
              Vérification de la session…
            </div>
          )}
        </div>

        {/* BADGE */}
        <div className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold mb-20 shadow-sm ${
          darkMode 
            ? 'bg-white/5 border border-white/10 text-[#D080A0]' 
            : 'bg-[#eaeaea] border border-slate-300 text-slate-700'
        }`}>
          <Zap size={14} className="text-[#D080A0]" /> Plateforme interactive pour mariages, anniversaires & soirées
        </div>

        {/* NOUVEAUTÉ : LOCATION DU PHOTOBOOTH */}
        <section className={`mb-24 grid w-full overflow-hidden rounded-[2rem] border shadow-2xl md:grid-cols-[1fr_1.05fr] ${
          darkMode ? 'border-[#D080A0]/40 bg-[#170c2c]' : 'border-[#D080A0]/50 bg-white'
        }`} aria-labelledby="photobooth-rental-title">
          <div className="relative min-h-64 md:min-h-[25rem]">
            <img src="/photobooth-location-1.jpg" alt="Photobooth PartyLens installé dans une salle de réception" className="absolute inset-0 h-full w-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#10071d]/80 via-transparent to-[#10071d]/10" />
            <span className="absolute left-5 top-5 inline-flex items-center gap-2 rounded-full border border-white/30 bg-[#170c2c]/85 px-4 py-2 text-xs font-black uppercase tracking-wider text-[#ffd4e4] backdrop-blur">
              <Sparkles size={15} /> Nouveauté PartyLens
            </span>
          </div>
          <div className="flex flex-col items-start justify-center p-7 sm:p-10 md:p-12">
            <p className="text-xs font-black uppercase tracking-[0.3em] text-[#c45b86]">Votre événement, en version clé en main</p>
            <h2 id="photobooth-rental-title" className={`mt-4 text-3xl font-black uppercase leading-tight sm:text-4xl ${darkMode ? 'text-white' : 'text-slate-900'}`}>
              La location du photobooth est arrivée !
            </h2>
            <p className={`mt-4 max-w-xl text-base leading-7 ${darkMode ? 'text-white/70' : 'text-slate-600'}`}>
              Profitez du photobooth numérique PartyLens livré et installé chez vous. Choisissez votre date, vos horaires et vos options directement en ligne.
            </p>
            <div className="mt-6 flex flex-wrap items-end gap-x-3 gap-y-1">
              <span className={`text-4xl font-black ${darkMode ? 'text-white' : 'text-slate-900'}`}>159 €</span>
              <span className={darkMode ? 'pb-1 text-white/60' : 'pb-1 text-slate-500'}>pour 24 h, hors livraison et options</span>
            </div>
            <Link href="/location-photobooth" className="mt-8 inline-flex min-h-16 w-full items-center justify-center gap-3 rounded-2xl bg-gradient-to-r from-[#c45b86] to-[#D080A0] px-7 py-5 text-center text-base font-black uppercase tracking-wide text-white shadow-xl shadow-[#D080A0]/25 transition hover:brightness-110 active:scale-[0.99] sm:w-auto sm:min-w-[22rem] sm:text-lg">
              Découvrir et réserver <ArrowRight size={22} />
            </Link>
            <p className={`mt-3 text-xs ${darkMode ? 'text-white/45' : 'text-slate-500'}`}>Réservation en ligne · Livraison et installation incluses dans le parcours</p>
          </div>
        </section>

        {/* SECTION TUTORIEL DÉTAILLÉ EN 8 ÉTAPES AVEC VISUELS */}
        <div className="w-full mb-24">
          <div className="text-center max-w-xl mx-auto mb-12">
            <h2 className={`text-2xl md:text-3xl font-extrabold tracking-tight mb-3 ${darkMode ? 'text-white' : 'text-slate-900'}`}>
              Guide complet : De l'inscription aux souvenirs
            </h2>
            <p className={`text-sm ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>
              Suivez les 8 étapes du parcours organisateur et invité pour comprendre l'expérience de bout en bout.
            </p>
          </div>

          {/* SÉLECTEUR DES 8 ÉTAPES (GRID DE NAVIGATION) */}
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-2 mb-6">
            {tutorialSteps.map((item, index) => (
              <button
                key={index}
                onClick={() => setActiveStep(index)}
                className={`p-2.5 rounded-xl text-left transition-all flex flex-col justify-between border ${
                  activeStep === index
                    ? darkMode
                      ? 'bg-gradient-to-br from-[#D080A0] to-[#F0A0C0] border-[#D080A0] shadow-md shadow-[#D080A0]/20'
                      : 'bg-[#D080A0] border-[#D080A0] shadow-sm'
                    : darkMode
                      ? 'bg-[#170c2c]/40 border-white/10 hover:border-white/20'
                      : 'bg-[#eaeaea]/60 border-slate-300 hover:bg-[#eaeaea]'
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className={`text-[9px] font-black px-1.5 py-0.5 rounded ${
                    activeStep === index 
                      ? 'bg-[#D080A0] text-white' 
                      : darkMode ? 'bg-white/10 text-slate-400' : 'bg-slate-300 text-slate-700'
                  }`}>
                    {item.step}
                  </span>
                  {item.icon}
                </div>
                <h4 className={`text-[10px] font-bold tracking-tight line-clamp-1 ${activeStep === index ? (darkMode ? 'text-white' : 'text-slate-900') : (darkMode ? 'text-slate-400' : 'text-slate-600')}`}>
                  {item.title.replace(/^[0-9]+\.\s*/, '')}
                </h4>
              </button>
            ))}
          </div>

          {/* CONTENEUR DE L'ÉTAPE ACTIVE AVEC VISUEL ET DESCRIPTIF */}
          <div className={`rounded-3xl p-6 md:p-10 border backdrop-blur-xl transition-all shadow-2xl grid grid-cols-1 md:grid-cols-12 gap-8 items-center ${
            darkMode ? 'bg-[#170c2c]/90 border-white/10' : 'bg-[#eaeaea]/90 border-slate-300/80'
          }`}>
            {/* Colonne Texte */}
            <div className="md:col-span-6 space-y-4 text-left">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#D080A0] text-[#D080A0] border border-[#D080A0]">
                <Sparkles size={12} /> {tutorialSteps[activeStep].badge}
              </div>
              <h3 className={`text-xl md:text-2xl font-black tracking-tight ${darkMode ? 'text-white' : 'text-slate-900'}`}>
                {tutorialSteps[activeStep].title}
              </h3>
              <p className={`text-xs font-bold uppercase tracking-wide ${darkMode ? 'text-[#D080A0]' : 'text-[#D080A0]'}`}>
                {tutorialSteps[activeStep].subtitle}
              </p>
              <p className={`text-xs md:text-sm leading-relaxed ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>
                {tutorialSteps[activeStep].desc}
              </p>

              <div className="pt-4 flex items-center gap-3">
                <button 
                  onClick={() => setActiveStep((prev) => (prev + 1) % 8)}
                  className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 border ${
                    darkMode 
                      ? 'bg-white/10 text-white border-white/10 hover:bg-white/20' 
                      : 'bg-[#dedede] text-slate-800 border-slate-300 hover:bg-[#d4d4d4]'
                  }`}
                >
                  <span>Étape suivante ({activeStep + 1}/8)</span>
                  <ArrowRight size={14} />
                </button>
              </div>
            </div>

            {/* Colonne Visuel (Intégration des photos du site) */}
            <div className={`md:col-span-6 rounded-2xl border flex flex-col items-center justify-center relative overflow-hidden min-h-[280px] group ${
              darkMode ? 'bg-black/50 border-white/10' : 'bg-white border-slate-300 shadow-inner'
            }`}>
              {/* Simulation d'une fenêtre de navigateur */}
              <div className="absolute top-0 inset-x-0 h-8 bg-black/20 backdrop-blur-md px-4 flex items-center justify-between border-b border-white/5 z-10">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#D080A0]"></span>
                  <span className="w-2.5 h-2.5 rounded-full bg-[#F0A0C0]/80"></span>
                  <span className="w-2.5 h-2.5 rounded-full bg-[#D080A0]"></span>
                </div>
                <span className="text-[10px] text-slate-400 font-mono tracking-wider">partylens.fr</span>
                <span className="text-[10px] text-[#D080A0] font-bold px-2 py-0.5 rounded bg-[#D080A0]">Étape {activeStep + 1}/8</span>
              </div>

              {/* CONTENEUR DE L'IMAGE DU SITE */}
              <div className="w-full h-full pt-8 flex items-center justify-center p-4">
                <img 
                  src={tutorialSteps[activeStep].image} 
                  alt="Aperçu PartyLens" 
                  className="w-full h-full object-cover rounded-xl shadow-lg border border-white/10" 
                />
              </div>
            </div>
          </div>
        </div>

        {/* SECTION FONCTIONNALITÉS */}
        <div className="w-full grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-24 text-left">
          <div className={`p-6 rounded-2xl transition-all shadow-sm ${darkMode ? 'bg-[#170c2c]/60 border border-white/10 hover:border-[#D080A0]' : 'bg-[#eaeaea]/70 border border-slate-300/80 hover:shadow-md'}`}>
            <div className={`w-fit p-3 rounded-xl mb-4 ${darkMode ? 'bg-[#D080A0] border border-[#D080A0] text-[#D080A0]' : 'bg-[#D080A0] border border-[#D080A0] text-[#D080A0]'}`}>
              <Camera size={20} />
            </div>
            <h3 className={`text-sm font-bold mb-1 ${darkMode ? 'text-white' : 'text-slate-900'}`}>Photos & Photobooth</h3>
            <p className={`text-xs leading-relaxed ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>Illimitées, avec cadres personnalisables intégrés pour smartphone ou tablette.</p>
          </div>

          <div className={`p-6 rounded-2xl transition-all shadow-sm ${darkMode ? 'bg-[#170c2c]/60 border border-white/10 hover:border-[#D080A0]' : 'bg-[#eaeaea]/70 border border-slate-300/80 hover:shadow-md'}`}>
            <div className={`w-fit p-3 rounded-xl mb-4 flex items-center gap-2 ${darkMode ? 'bg-[#D080A0] border border-[#D080A0] text-[#D080A0]' : 'bg-[#D080A0] border border-[#D080A0] text-[#D080A0]'}`}>
              <MessageSquareText size={18} />
              <Mic size={18} />
            </div>
            <h3 className={`text-sm font-bold mb-1 ${darkMode ? 'text-white' : 'text-slate-900'}`}>Livre d'Or Vocal & Numérique</h3>
            <p className={`text-xs leading-relaxed ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>Recueillez les messages vocaux de vos invités, automatiquement retranscrits et disponibles en ligne.</p>
          </div>

          <div className={`p-6 rounded-2xl transition-all shadow-sm ${darkMode ? 'bg-[#170c2c]/60 border border-white/10 hover:border-[#D080A0]' : 'bg-[#eaeaea]/70 border border-slate-300/80 hover:shadow-md'}`}>
            <div className={`w-fit p-3 rounded-xl mb-4 ${darkMode ? 'bg-[#D080A0] border border-[#D080A0] text-[#D080A0]' : 'bg-[#D080A0] border border-[#D080A0] text-[#D080A0]'}`}>
              <Music size={20} />
            </div>
            <h3 className={`text-sm font-bold mb-1 ${darkMode ? 'text-white' : 'text-slate-900'}`}>Ambiance DJ</h3>
            <p className={`text-xs leading-relaxed ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>Interface dédiée pour permettre à vos invités de suggérer leurs titres favoris.</p>
          </div>

          <div className={`p-6 rounded-2xl transition-all shadow-sm ${darkMode ? 'bg-[#170c2c]/60 border border-white/10 hover:border-[#D080A0]' : 'bg-[#eaeaea]/70 border border-slate-300/80 hover:shadow-md'}`}>
            <div className={`w-fit p-3 rounded-xl mb-4 ${darkMode ? 'bg-[#D080A0] border border-[#D080A0] text-[#D080A0]' : 'bg-indigo-50 border border-indigo-100 text-indigo-700'}`}>
              <LayoutGrid size={20} />
            </div>
            <h3 className={`text-sm font-bold mb-1 ${darkMode ? 'text-white' : 'text-slate-900'}`}>Diaporama Live</h3>
            <p className={`text-xs leading-relaxed ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>Projection en temps réel des photos de la soirée sur grand écran.</p>
          </div>
        </div>

        <div className="mb-20 w-full">
          <GoogleReviewsSection darkMode={darkMode} compact />
        </div>

        {/* SECTION TARIFS */}
        <div className="w-full text-center mb-10">
          <h2 className={`text-2xl md:text-3xl font-extrabold tracking-tight mb-2 ${darkMode ? 'text-white' : 'text-slate-900'}`}>Des tarifs simples et transparents</h2>
          <p className={`text-sm ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>Pas d'abonnement caché, payez uniquement pour votre événement.</p>
        </div>

        <div className={`mb-8 rounded-3xl border p-7 md:p-8 text-left ${darkMode ? 'border-[#D080A0]/60 bg-[#1b0d36] shadow-lg shadow-[#D080A0]/10' : 'border-[#D080A0]/50 bg-white shadow-sm'}`}>
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            <div className="flex-1">
              <div className="flex flex-wrap items-baseline gap-3 mb-2">
                <h3 className="text-xl font-black italic text-[#D080A0]">ESSAI GRATUIT</h3>
                <span className={`text-3xl font-black ${darkMode ? 'text-white' : 'text-slate-900'}`}>0€</span>
                <span className={`text-[10px] font-bold uppercase tracking-wider ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>une seule soirée test</span>
              </div>
              <p className={`mb-4 text-sm ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>Découvre PartyLens sans carte bancaire. La soirée d’essai dure 7 jours après sa création.</p>
              <ul className={`grid gap-2 sm:grid-cols-2 xl:grid-cols-4 text-xs font-semibold ${darkMode ? 'text-slate-200' : 'text-slate-700'}`}>
                {[
                  'Date de soirée dans les 7 prochains jours',
                  'Photobooth limité à 5 photos, sans vidéo',
                  'Options invitées et diaporama désactivés',
                  'Régie en lecture seule, sans export'
                ].map((feature) => <li key={feature} className="flex items-start gap-2"><Check size={15} className="mt-0.5 shrink-0 text-[#D080A0]" />{feature}</li>)}
              </ul>
              <p className={`mt-3 text-xs ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>Après l’essai, le propriétaire garde l’accès en consultation. Aucun paiement n’est demandé.</p>
            </div>
            {authReady ? <Link
              href={signedInUser ? '/admin/plan-selection?trial=1' : '/register?demo=true'}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#D080A0] px-7 py-4 text-center text-xs font-black uppercase tracking-wide text-white shadow-md transition hover:brightness-105"
            >Créer mon test gratuit <ArrowRight size={16} /></Link> : <span aria-live="polite" className="shrink-0 rounded-xl border border-[#D080A0]/40 px-7 py-4 text-center text-xs font-bold text-[#D080A0]">Vérification du compte…</span>}
          </div>
        </div>

        <div className="w-full grid grid-cols-1 md:grid-cols-2 gap-8 mb-20 text-left">
          {plans.map((plan, index) => (
            <div 
              key={index}
              className={`relative p-8 md:p-10 rounded-3xl flex flex-col transition-all duration-300 backdrop-blur-2xl ${
                plan.isUsb 
                  ? darkMode 
                    ? 'border-2 border-[#D080A0] bg-[#1b0d36] shadow-2xl shadow-[#D080A0]/20' 
                    : 'border-2 border-[#D080A0] bg-[#eaeaea] shadow-xl shadow-[#D080A0]/20'
                  : darkMode 
                    ? 'border border-white/10 bg-[#150a28]/80' 
                    : 'border border-slate-300/90 bg-[#eaeaea]/80 shadow-sm hover:shadow-md'
              }`}
            >
              {plan.isUsb && (
                <div className="absolute -top-3.5 right-8 bg-gradient-to-r from-[#D080A0] to-[#D080A0] text-white text-[10px] font-bold px-4 py-1.5 rounded-full uppercase tracking-wider shadow-md flex items-center gap-1.5">
                  <Sparkles size={12} /> Le plus populaire
                </div>
              )}

              <h3 className={`text-2xl font-extrabold tracking-tight mb-1 ${darkMode ? 'text-white' : 'text-slate-900'}`}>
                {plan.name}
              </h3>
              <p className={`text-xs font-medium mb-6 ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>{plan.desc}</p>

              <div className={`flex items-baseline gap-1.5 mb-8 pb-6 border-b ${darkMode ? 'border-white/10' : 'border-slate-300/70'}`}>
                <span className={`text-5xl font-black tracking-tight ${darkMode ? 'text-white' : 'text-slate-900'}`}>{plan.price.split('€')[0]}</span>
                <span className="text-3xl font-black text-[#D080A0]">€</span>
                <span className={`text-[10px] font-bold uppercase tracking-wider ml-2 px-3 py-1 rounded-md border ${
                  darkMode ? 'bg-white/5 text-slate-400 border-white/10' : 'bg-[#dedede] text-slate-800 border-slate-300'
                }`}>{plan.period}</span>
              </div>

              <ul className="space-y-3.5 flex-1 mb-8">
                {plan.features.map((feature, i) => (
                  <li key={i} className={`flex items-start gap-3 text-[11px] font-semibold tracking-wider leading-relaxed ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>
                    <Check size={16} className="text-[#D080A0] shrink-0 mt-0.5" strokeWidth={3} />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>

              <Link href={plan.href} className={`w-full py-4 text-center rounded-xl font-bold uppercase tracking-wider text-xs transition-all flex items-center justify-center gap-2 ${
                plan.isUsb 
                  ? 'bg-gradient-to-r from-[#D080A0] to-[#D080A0] text-white shadow-lg shadow-[#D080A0]/20 hover:brightness-110 active:scale-[0.98]' 
                  : darkMode 
                    ? 'bg-white/10 text-white border border-white/10 hover:bg-white hover:text-slate-950 active:scale-[0.98]' 
                    : 'bg-[#dedede] text-slate-900 border border-slate-300 hover:bg-slate-900 hover:text-white active:scale-[0.98]'
              }`}>
                {plan.isUsb ? 'Commander le Forfait Clé USB' : 'Choisir ce forfait'}
              </Link>
            </div>
          ))}
        </div>

        {/* TRUST BANNER */}
        <div className={`w-full rounded-2xl p-6 flex flex-col md:flex-row items-center justify-between gap-4 text-center md:text-left shadow-sm ${
          darkMode ? 'bg-white/[0.02] border border-white/10' : 'bg-eaeaea border border-slate-300'
        }`}>
          <div className="flex items-center gap-4">
            <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${
              darkMode ? 'bg-[#D080A0] border border-[#D080A0] text-[#D080A0]' : 'bg-[#D080A0] border border-[#D080A0] text-[#D080A0]'
            }`}>
              <ShieldCheck size={24} />
            </div>
            <div>
              <h4 className={`font-bold text-sm ${darkMode ? 'text-white' : 'text-slate-900'}`}>Paiement 100% sécurisé & Support réactif</h4>
              <p className={`text-xs ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>Une question sur votre installation ? Notre équipe vous accompagne avant et pendant votre événement.</p>
            </div>
          </div>
          <Link href="/contact" className={`px-5 py-2.5 rounded-xl text-xs font-bold transition-all border whitespace-nowrap ${
            darkMode ? 'bg-white/10 hover:bg-white/15 text-white border-white/10' : 'bg-[#dedede] hover:bg-[#d4d4d4] text-slate-800 border-slate-300'
          }`}>
            Nous contacter
          </Link>
        </div>

      </div>

      {/* FOOTER */}
      <footer className={`mt-20 pt-8 relative z-10 w-full text-center border-t max-w-5xl ${darkMode ? 'border-white/10 text-slate-500' : 'border-slate-300 text-slate-500'}`}>
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pb-6">
          <p className="text-xs">© 2026 PartyLens. Tous droits réservés.</p>
          <div className={`flex items-center gap-6 text-xs ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>
            <Link href="/mentions-legales" className="hover:underline">Mentions légales</Link>
            <Link href="/cgv" className="hover:underline">CGV</Link>
            <Link href="/avis" className="hover:underline">Avis clients</Link>
          </div>
        </div>
      </footer>
    </main>
  );
}
