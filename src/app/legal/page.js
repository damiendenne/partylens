"use client";

import { useThemeMode } from "@/hooks/useThemeMode";
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, FileText, Scale, ShieldCheck, Sun, Moon, LockKeyhole } from 'lucide-react';
import { Logo } from '@/components/logo';
import Link from 'next/link';

const documents = [
  { id: 'cgu', label: "Conditions d'utilisation", icon: FileText },
  { id: 'cgv', label: 'Conditions de vente', icon: Scale },
  { id: 'privacy', label: 'Confidentialité', icon: LockKeyhole },
  { id: 'mentions', label: 'Mentions légales', icon: ShieldCheck },
];

function Section({ title, children, darkMode }) {
  return (
    <section className="space-y-2">
      <h3 className="text-xs font-black uppercase tracking-widest text-[#B85B83]">{title}</h3>
      <div className={darkMode ? 'text-slate-300' : 'text-[#493544]'}>{children}</div>
    </section>
  );
}

export default function LegalPage({ initialTab = 'cgu' }) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState(initialTab);
  const [darkMode, setDarkMode] = useThemeMode();
  useEffect(() => {
    const tab = new URLSearchParams(location.search).get("tab");
    if (documents.some(item => item.id === tab)) setActiveTab(tab);
  }, []);
  const title = documents.find((document) => document.id === activeTab)?.label || documents[0].label;

  return (
    <main className={`min-h-screen relative overflow-x-hidden font-sans pb-16 px-6 md:p-12 transition-colors duration-300 ${darkMode ? 'bg-[#0f071e] text-slate-100' : 'bg-[#f7f2f5] text-[#2b1d29]'}`}>
      <button onClick={() => setDarkMode(!darkMode)} className={`fixed top-6 right-6 z-50 flex items-center gap-2 px-4 py-2 rounded-full text-xs font-bold shadow-md border ${darkMode ? 'bg-white/10 text-[#F0A0C0] border-white/20' : 'bg-white text-[#493544] border-[#dfcbd5]'}`} aria-label="Changer le mode d'affichage">
        {darkMode ? <Sun size={15} /> : <Moon size={15} />}<span>{darkMode ? 'Mode clair' : 'Mode sombre'}</span>
      </button>
      <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none"><div className={`absolute top-[15%] left-1/2 -translate-x-1/2 w-[700px] h-[500px] rounded-full blur-[130px] ${darkMode ? 'bg-[#D080A0]/20' : 'bg-[#D080A0]/15'}`} /></div>

      <div className="w-full max-w-5xl mx-auto relative z-10">
        <header className="mb-10 flex flex-col gap-6 md:flex-row justify-between items-center pt-6">
          <Link href="/" className={`self-start md:self-auto flex items-center gap-2 text-[11px] font-black uppercase tracking-wider px-4 py-2.5 rounded-2xl border shadow-md no-underline ${darkMode ? 'bg-white/10 text-white border-white/20' : 'bg-white text-[#493544] border-[#dfcbd5]'}`}><ArrowLeft size={16} /> Accueil</Link>
          <Logo className="drop-shadow-md" classNameLogo="w-20 md:w-24" classNameText="text-2xl md:text-3xl mt-3" />
          <div className="w-20 hidden md:block" />
        </header>

        <div className="text-center mb-8"><h1 className={`text-3xl md:text-5xl font-black italic uppercase tracking-tight mb-3 ${darkMode ? 'text-white' : 'text-[#2b1d29]'}`}>DOCUMENTS <span className="text-[#C76B91]">LÉGAUX</span></h1><p className="text-[10px] font-black uppercase tracking-[0.3em] text-[#B85B83]">Des informations claires sur PartyLens</p></div>

        <div className="flex flex-wrap justify-center gap-3 mb-8">
          {documents.map(({ id, label, icon: Icon }) => <button key={id} onClick={() => setActiveTab(id)} className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-black uppercase text-[10px] tracking-wider border transition-all ${activeTab === id ? 'bg-[#C9789B] border-[#C9789B] text-white shadow-lg scale-[1.02]' : darkMode ? 'bg-white/5 border-white/10 text-white/75' : 'bg-white border-[#dfcbd5] text-[#493544]'}`}><Icon size={16} /> {label}</button>)}
        </div>

        <article className={`p-8 md:p-12 rounded-[36px] border shadow-xl ${darkMode ? 'bg-[#170c2c]/90 border-white/10' : 'bg-white/90 border-[#ead8e0]'}`}>
          <div className={`mb-8 border-b pb-5 ${darkMode ? 'border-white/10' : 'border-[#ead8e0]'}`}><p className="text-[10px] font-black uppercase tracking-[0.25em] text-[#B85B83]">PartyLens France</p><h2 className={`mt-2 text-2xl md:text-3xl font-black uppercase italic ${darkMode ? 'text-white' : 'text-[#2b1d29]'}`}>{title}</h2><p className={`mt-2 text-xs ${darkMode ? 'text-slate-400' : 'text-[#765d6c]'}`}>Dernière mise à jour : 14 décembre 2026</p></div>

          {activeTab === 'cgu' && <div className="space-y-7 text-sm leading-7">
            <Section title="1. Objet" darkMode={darkMode}><p>PartyLens est une plateforme qui permet à un organisateur de créer un espace pour un événement : galerie photo, diaporama live, photobooth depuis un téléphone ou une tablette, livre d'or écrit et audio, demandes musicales et demandes karaoké lorsque l'option est activée.</p></Section>
            <Section title="2. Compte et événement" darkMode={darkMode}><p>L'organisateur fournit des informations exactes et protège ses identifiants. Il est responsable de son compte, du lien ou QR code partagé avec ses invités et des réglages de son événement. Un compte DJ ou prestataire peut utiliser les fonctions prévues par l'offre choisie.</p></Section>
            <Section title="3. Contenus envoyés" darkMode={darkMode}><p>L'organisateur et les invités restent responsables des photos, vidéos, messages, audios, titres et demandes qu'ils publient. Sont interdits les contenus illégaux, haineux, pornographiques, violents, diffamatoires, portant atteinte à la vie privée ou aux droits de tiers. L'organisateur peut modérer ou supprimer les contenus depuis sa régie.</p></Section>
            <Section title="4. Droit à l'image" darkMode={darkMode}><p>L'organisateur doit informer ses invités du fonctionnement de l'événement et s'assurer qu'il dispose des autorisations nécessaires pour diffuser les contenus et images. Un invité qui publie un contenu doit disposer des droits nécessaires. Toute demande de retrait peut être adressée à contact@partylens.fr.</p></Section>
            <Section title="5. Musique, YouTube et Spotify" darkMode={darkMode}><p>Les connexions YouTube ou Spotify sont facultatives et concernent le compte de l'organisateur. PartyLens ne demande pas le mot de passe de ces services. Les demandes acceptées peuvent être recherchées et ajoutées à une playlist selon les autorisations accordées par le service concerné. Les conditions de YouTube et Spotify restent applicables.</p></Section>
            <Section title="6. Disponibilité et modération" darkMode={darkMode}><p>PartyLens met en œuvre des moyens raisonnables pour maintenir le service, sans garantir une disponibilité permanente. Une maintenance, une panne réseau, un problème de service tiers ou un événement indépendant de PartyLens peut interrompre temporairement une fonction.</p></Section>
            <Section title="7. Suspension et clôture" darkMode={darkMode}><p>PartyLens peut suspendre ou fermer un compte ou un événement en cas d'utilisation abusive, de contenu illicite, de risque pour la sécurité ou de non-paiement. L'organisateur peut clôturer son événement et demander la suppression de ses données.</p></Section>
          </div>}

          {activeTab === 'cgv' && <div className="space-y-7 text-sm leading-7">
            <Section title="1. Prestataire et offres" darkMode={darkMode}><p>PartyLens France, exploité par Damien Denne, propose des services numériques pour les événements. Les offres et prix applicables sont ceux affichés au moment de la commande. À la date de mise à jour, le site affiche notamment un forfait unique à 9,99 €, un forfait avec clé USB à 24,99 € et une clé USB supplémentaire à 15 €.</p></Section>
            <Section title="2. Commande" darkMode={darkMode}><p>La commande est validée lorsque le client confirme son choix, accepte les présentes conditions et réalise le paiement. Un récapitulatif est présenté avant le paiement. Les événements et options sont activés après confirmation du paiement par Stripe.</p></Section>
            <Section title="3. Paiement" darkMode={darkMode}><p>Le paiement est effectué par carte bancaire via Stripe. PartyLens ne conserve pas les données complètes de la carte bancaire. En cas d'échec ou de rejet du paiement, l'activation ou l'option concernée peut rester indisponible.</p></Section>
            <Section title="4. Clé USB et livraison" darkMode={darkMode}><p>Lorsque l'offre comprend une clé USB ou lorsqu'une clé supplémentaire est commandée, le client doit fournir une adresse complète. La préparation et l'expédition dépendent de la disponibilité des souvenirs et du transporteur. Un numéro de suivi peut être transmis lorsqu'il est disponible. Les délais annoncés sont indicatifs sauf engagement écrit contraire.</p></Section>
            <Section title="5. Rétractation" darkMode={darkMode}><p>Pour un service numérique ou un événement dont l'exécution commence avant la fin du délai légal, le client peut demander le démarrage immédiat et reconnaître que son droit de rétractation peut être perdu dans les conditions prévues par la loi. Pour un produit physique, le droit de rétractation s'applique selon les règles légales et leurs exceptions. Une demande doit être envoyée à contact@partylens.fr.</p></Section>
            <Section title="6. Location du photobooth et caution" darkMode={darkMode}><p>La location du photobooth est conclue pour une durée de 24 heures, avec livraison, installation et récupération selon les horaires convenus. Une caution de <strong>300 €</strong> est demandée avec le paiement. Elle est restituée au plus tard dans les 14 jours après la récupération si aucune dégradation, perte ou anomalie n'est constatée. En cas de casse ou de dommage déclaré, la restitution peut intervenir dans un délai maximal d'un mois, le temps d'obtenir le prix de la réparation ou du remplacement et de procéder aux vérifications nécessaires. Le client est informé de toute retenue éventuelle avec les justificatifs disponibles.</p></Section>
            <Section title="7. Remboursement et réclamation" darkMode={darkMode}><p>Toute difficulté doit être signalée rapidement avec le numéro de commande ou l'adresse du compte. PartyLens examine la demande et applique les garanties et droits prévus par la réglementation applicable.</p></Section>
          </div>}

          {activeTab === 'privacy' && <div className="space-y-7 text-sm leading-7">
            <Section title="1. Responsable du traitement" darkMode={darkMode}><p>Le responsable du traitement est PartyLens France. Contact : contact@partylens.fr - 07 87 01 60 77 - 30 Trouhel, 44460 Fégréac, France.</p></Section>
            <Section title="2. Données collectées" darkMode={darkMode}><p>Selon l'utilisation du site, PartyLens peut traiter l'adresse e-mail, le mot de passe géré par Firebase Authentication, le téléphone, l'adresse de facturation, les informations d'événement, les photos, vidéos, messages audio, messages du livre d'or, demandes musicales ou karaoké et les informations nécessaires aux commandes. Dans le photobooth, le flux de la caméra est utilisé sur l'appareil pour afficher l'aperçu et, si un fond virtuel est activé, effectuer le détourage. La photo est envoyée à la galerie PartyLens uniquement lorsque l'utilisateur la prend.</p></Section>
            <Section title="3. Finalités et bases" darkMode={darkMode}><p>Ces données servent à créer et sécuriser un compte, fournir les fonctions de l'événement, modérer les contenus, traiter les paiements et livraisons, répondre au support et respecter les obligations légales. Le traitement repose selon le cas sur l'exécution du contrat, le consentement, l'intérêt légitime ou une obligation légale.</p></Section>
            <Section title="4. Destinataires" darkMode={darkMode}><p>Les données peuvent être traitées par Firebase pour l'authentification, la base et le stockage, Stripe pour le paiement, Vercel pour l'hébergement de l'application et Resend ou Brevo pour certains e-mails. YouTube ou Spotify peuvent intervenir lorsque l'organisateur active une connexion à ces services. PartyLens ne vend pas les données personnelles.</p></Section>
            <Section title="5. Conservation et suppression" darkMode={darkMode}><p>Les données sont conservées pendant la durée nécessaire au compte, à l'événement, au support et aux obligations légales. L'organisateur peut demander la suppression d'un événement ou de son compte, sous réserve des données qui doivent être conservées légalement.</p></Section>
            <Section title="6. Vos droits" darkMode={darkMode}><p>Vous pouvez demander l'accès, la rectification, l'effacement, la limitation ou l'opposition lorsque ces droits s'appliquent. Écrivez à contact@partylens.fr en précisant votre demande. Vous pouvez également contacter la CNIL.</p></Section>
          </div>}

          {activeTab === 'mentions' && <div className="space-y-7 text-sm leading-7">
            <Section title="Éditeur" darkMode={darkMode}><p>Nom commercial : PartyLens France<br />Exploitant : Damien Denne<br />SIRET : 10456039600012<br />Adresse : 30 Trouhel, 44460 Fégréac, France<br />E-mail : contact@partylens.fr<br />Téléphone : 07 87 01 60 77</p></Section>
            <Section title="Directeur de la publication" darkMode={darkMode}><p>Damien Denne.</p></Section>
            <Section title="Hébergement" darkMode={darkMode}><p>Application hébergée par Vercel Inc. Les services de données utilisés par l'application sont fournis notamment par Google Firebase. Les coordonnées détaillées des prestataires sont disponibles dans leurs mentions légales respectives.</p></Section>
            <Section title="Propriété intellectuelle" darkMode={darkMode}><p>Les éléments PartyLens, notamment le logo, les textes, le design, les composants et le code, ne peuvent pas être reproduits ou réutilisés sans autorisation. Les contenus envoyés par les utilisateurs restent sous leur responsabilité et leurs droits.</p></Section>
            <Section title="Contact et signalement" darkMode={darkMode}><p>Pour toute question, demande de retrait ou signalement de contenu, contactez contact@partylens.fr en décrivant précisément le contenu concerné et l'événement associé.</p></Section>
          </div>}
        </article>

        <footer className={`mt-10 w-full text-center border-t pt-6 ${darkMode ? 'border-white/10 text-slate-500' : 'border-[#dfcbd5] text-[#765d6c]'}`}><p className="text-[10px] uppercase font-black tracking-[0.35em]">Powered by PartyLens</p></footer>
      </div>
    </main>
  );
}
