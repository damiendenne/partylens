"use client";
import { useThemeMode } from "@/hooks/useThemeMode";
import { useState, useEffect } from 'react';
import { Logo } from '@/components/logo';
import Link from 'next/link';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { GoogleReviewsSection } from '@/components/GoogleReviewsSection';
import { AndroidDownloadButton } from '@/components/AndroidDownloadButton';
import { Camera, Music, Check, ArrowRight, Sparkles, MessageSquareText, LayoutGrid, ShieldCheck, Zap, Sun, Moon, BookOpen, Mic } from 'lucide-react';
import './home-promo.css';

export default function HomePage() {
  const [darkMode, setDarkMode] = useThemeMode();
  const [authReady, setAuthReady] = useState(false);
  const [signedInUser, setSignedInUser] = useState(null);

  useEffect(() => onAuthStateChanged(auth, (user) => {
    setSignedInUser(user && !user.isAnonymous ? user : null);
    setAuthReady(true);
  }), []);

  const plans = [
    {
      name: "ESSAI GRATUIT",
      price: "0€",
      period: "/ 1 SOIRÉE TEST",
      desc: "Découvre PartyLens sans carte bancaire. L’essai dure 7 jours après la création.",
      features: [
        "UNE SEULE SOIRÉE, DATÉE DANS LES 7 PROCHAINS JOURS",
        "PHOTOBOOTH : 5 PHOTOS MAXIMUM, SANS VIDÉO",
        "OPTIONS INVITÉS ET DIAPORAMA DÉSACTIVÉS",
        "RÉGIE EN LECTURE SEULE, SANS EXPORT",
        "APRÈS 7 JOURS, LE PROPRIÉTAIRE GARDE L’ACCÈS EN CONSULTATION",
        "AUCUN PAIEMENT DEMANDÉ"
      ],
      isTrial: true,
      isUsb: false,
      href: "/register?demo=true"
    },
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
        <Link href="/tutoriel" className={`absolute left-0 top-0 inline-flex items-center gap-2 rounded-full border px-4 py-2.5 text-sm font-bold shadow-sm transition hover:-translate-y-0.5 ${darkMode ? 'border-white/15 bg-white/5 text-white hover:bg-white/10' : 'border-[#d8c6d0] bg-white/80 text-[#401b32] hover:bg-white'}`}>
          <BookOpen size={17} /> Tutoriel du site
        </Link>
        <Link href="/buzzlive" className={`buzzlive-play-nav absolute right-0 top-0 inline-flex items-center gap-2 rounded-full border px-4 py-2.5 text-sm font-bold shadow-sm transition hover:-translate-y-0.5 ${darkMode ? 'border-[#f0a0c0]/40 bg-[#d080a0]/15 text-[#ffd4e4] hover:bg-[#d080a0]/25' : 'border-[#d8c6d0] bg-white/80 text-[#8f315e] hover:bg-white'}`}>
          <Zap size={17} /> Jouer à BuzzLive
        </Link>
        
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

        <AndroidDownloadButton href="/telecharger" darkMode={darkMode} className="-mt-12 mb-20" />

        <div className="mb-16 grid w-full grid-cols-1 items-stretch gap-6 lg:grid-cols-2">
          <section className="buzzlive-promo h-full w-full" aria-label="Nouveauté BuzzLive">
            <div className="buzzlive-promo__art">
              <img src="/buzzlive-home-promo-festive.png" alt="Nouveau chez PartyLens : BuzzLive, le blind test en visio. Essai gratuit puis 4,99 euros pour créer un salon." className="buzzlive-promo__image" />
              <img src="/buzzlive-home-promo-festive.png" alt="" aria-hidden="true" className="buzzlive-promo__pulse-copy buzzlive-promo__pulse-copy--badge" />
              <img src="/buzzlive-home-promo-festive.png" alt="" aria-hidden="true" className="buzzlive-promo__pulse-copy buzzlive-promo__pulse-copy--title" />
              <img src="/buzzlive-home-promo-festive.png" alt="" aria-hidden="true" className="buzzlive-promo__pulse-copy buzzlive-promo__pulse-copy--offer" />
              <Music className="buzzlive-promo__note buzzlive-promo__note--cyan" aria-hidden="true" />
              <Music className="buzzlive-promo__note buzzlive-promo__note--pink" aria-hidden="true" />
              <Music className="buzzlive-promo__note buzzlive-promo__note--small" aria-hidden="true" />
              <Music className="buzzlive-promo__note buzzlive-promo__note--left" aria-hidden="true" />
              <Music className="buzzlive-promo__note buzzlive-promo__note--right" aria-hidden="true" />
              <Music className="buzzlive-promo__note buzzlive-promo__note--lower" aria-hidden="true" />
              <Music className="buzzlive-promo__note buzzlive-promo__note--upper-right" aria-hidden="true" />
              <Music className="buzzlive-promo__note buzzlive-promo__note--mid-left" aria-hidden="true" />
              <Music className="buzzlive-promo__note buzzlive-promo__note--mid-right" aria-hidden="true" />
              <Music className="buzzlive-promo__note buzzlive-promo__note--far-right" aria-hidden="true" />
              <Link href="/buzzlive" className="buzzlive-promo__cta-hit" aria-label="Jouer à BuzzLive : ouvrir le blind test en visio"><span className="sr-only">Jouer à BuzzLive</span></Link>
            </div>
          </section>
          <section className={`grid h-full grid-rows-[auto_1fr] overflow-hidden rounded-[2rem] border shadow-2xl ${darkMode ? 'border-[#D080A0]/40 bg-[#170c2c]' : 'border-[#D080A0]/50 bg-white'}`} aria-labelledby="photobooth-rental-title">
            <div className="relative aspect-[16/9]">
              <img src="/photobooth-location-1.jpg" alt="Photobooth PartyLens installé dans une salle de réception" className="absolute inset-0 h-full w-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#10071d]/80 via-transparent to-[#10071d]/10" />
              <span className="absolute left-5 top-5 inline-flex items-center gap-2 rounded-full border border-white/30 bg-[#170c2c]/85 px-4 py-2 text-xs font-black uppercase tracking-wider text-[#ffd4e4] backdrop-blur"><Sparkles size={15} /> Nouveauté PartyLens</span>
            </div>
            <div className="flex flex-col items-start p-6 sm:p-8">
              <p className="text-xs font-black uppercase tracking-[0.3em] text-[#c45b86]">Votre événement, en version clé en main</p>
              <h2 id="photobooth-rental-title" className={`mt-3 text-2xl font-black uppercase leading-tight sm:text-3xl ${darkMode ? 'text-white' : 'text-slate-900'}`}>La location du photobooth est arrivée !</h2>
              <p className={`mt-3 text-sm leading-6 ${darkMode ? 'text-white/70' : 'text-slate-600'}`}>Profitez du photobooth numérique PartyLens livré et installé chez vous. Choisissez votre date, vos horaires et vos options directement en ligne.</p>
              <div className="mt-5 flex flex-wrap items-end gap-x-3 gap-y-1"><span className={`text-3xl font-black ${darkMode ? 'text-white' : 'text-slate-900'}`}>159 €</span><span className={darkMode ? 'pb-1 text-sm text-white/60' : 'pb-1 text-sm text-slate-500'}>pour 24 h, hors livraison et options</span></div>
              <Link href="/location-photobooth" className="mt-auto inline-flex min-h-14 w-full items-center justify-center gap-3 rounded-2xl bg-gradient-to-r from-[#c45b86] to-[#D080A0] px-5 py-4 text-center text-sm font-black uppercase tracking-wide text-white shadow-xl shadow-[#D080A0]/25 transition hover:brightness-110 active:scale-[0.99] sm:text-base">Découvrir et réserver <ArrowRight size={20} /></Link>
              <p className={`mt-3 text-xs ${darkMode ? 'text-white/45' : 'text-slate-500'}`}>Réservation en ligne · Livraison et installation incluses dans le parcours</p>
            </div>
          </section>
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

        <div className="w-full grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 mb-20 text-left items-stretch">
          {plans.map((plan, index) => (
            <div 
              key={index}
              className={`relative p-6 xl:p-7 rounded-3xl flex flex-col transition-all duration-300 backdrop-blur-2xl ${
                plan.isUsb 
                  ? darkMode 
                    ? 'border-2 border-[#D080A0] bg-[#1b0d36] shadow-2xl shadow-[#D080A0]/20' 
                    : 'border-2 border-[#D080A0] bg-[#eaeaea] shadow-xl shadow-[#D080A0]/20'
                  : plan.isTrial
                    ? darkMode
                      ? 'border border-[#D080A0]/60 bg-[#1b0d36]/80 shadow-lg shadow-[#D080A0]/10'
                      : 'border border-[#D080A0]/50 bg-white shadow-sm'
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

              <h3 className={`text-xl xl:text-2xl font-extrabold tracking-tight mb-1 ${plan.isTrial ? 'text-[#D080A0]' : darkMode ? 'text-white' : 'text-slate-900'}`}>
                {plan.name}
              </h3>
              <p className={`text-xs font-medium mb-6 ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>{plan.desc}</p>

              <div className={`flex items-baseline gap-1.5 mb-8 pb-6 border-b ${darkMode ? 'border-white/10' : 'border-slate-300/70'}`}>
                <span className={`text-4xl xl:text-5xl font-black tracking-tight ${darkMode ? 'text-white' : 'text-slate-900'}`}>{plan.price.split('€')[0]}</span>
                <span className="text-2xl xl:text-3xl font-black text-[#D080A0]">€</span>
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

              <Link href={plan.isTrial ? (signedInUser ? '/admin/plan-selection?trial=1' : plan.href) : plan.href} aria-disabled={plan.isTrial && !authReady} className={`w-full py-3.5 text-center rounded-xl font-bold uppercase tracking-wider text-[10px] xl:text-xs transition-all flex items-center justify-center gap-2 ${
                plan.isTrial
                  ? 'bg-gradient-to-r from-[#D080A0] to-[#D080A0] text-white shadow-lg shadow-[#D080A0]/20 hover:brightness-110 active:scale-[0.98]'
                  : plan.isUsb
                  ? 'bg-gradient-to-r from-[#D080A0] to-[#D080A0] text-white shadow-lg shadow-[#D080A0]/20 hover:brightness-110 active:scale-[0.98]' 
                  : darkMode 
                    ? 'bg-white/10 text-white border border-white/10 hover:bg-white hover:text-slate-950 active:scale-[0.98]' 
                    : 'bg-[#dedede] text-slate-900 border border-slate-300 hover:bg-slate-900 hover:text-white active:scale-[0.98]'
              }`}>
                {plan.isTrial ? (authReady ? 'Créer mon test gratuit' : 'Vérification du compte…') : plan.isUsb ? 'Commander le Forfait Clé USB' : 'Choisir ce forfait'}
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
            <Link href="/telecharger" className="hover:underline">Application Android</Link>
            <Link href="/mentions-legales" className="hover:underline">Mentions légales</Link>
            <Link href="/cgv" className="hover:underline">CGV</Link>
            <Link href="/avis" className="hover:underline">Avis clients</Link>
          </div>
        </div>
      </footer>
    </main>
  );
}
