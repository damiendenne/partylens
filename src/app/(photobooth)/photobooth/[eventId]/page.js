"use client";

import { useRef, useEffect, useState, use, useCallback } from "react";
import { X, Maximize2, Images, Mail, ArrowRight, CheckCircle2, Shuffle, Sun, Moon, Sparkles, SlidersHorizontal } from "lucide-react";
import { db, storage } from "@/lib/firebase";
import { ensureGuestSession } from "@/lib/guestAuth";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { setDoc, serverTimestamp, doc, onSnapshot } from "firebase/firestore";
import { moderateImage } from "@/lib/moderateImage";

const PHOTO_QUEUE_DB = "partylens-photobooth-queue";
const PHOTO_QUEUE_STORE = "photos";
const PHOTO_BACKDROP_ASSETS = {
  "birthday-rose": { src: "/photobooth-backgrounds/anniversaire-plum.jpg", title: "JOYEUX ANNIVERSAIRE" },
  "birthday-pastel": { src: "/photobooth-backgrounds/anniversaire-pastel.jpg", title: "JOYEUX ANNIVERSAIRE" },
  "new-year-paris": { src: "/photobooth-backgrounds/nouvel-an-paris.jpg", title: "BONNE ANNÉE" },
  "new-year-silver": { src: "/photobooth-backgrounds/new-year-silver-champagne.jpg" },
  "new-year-disco": { src: "/photobooth-backgrounds/new-year-disco-2027.webp" },
  "new-year-clock": { src: "/photobooth-backgrounds/new-year-countdown-clock.webp" },
  "new-year-aqua": { src: "/photobooth-backgrounds/new-year-aqua-2027.webp" },
  "new-year-fireworks": { src: "/photobooth-backgrounds/new-year-fireworks-2027.jpg" },
  "new-year-ornate": { src: "/photobooth-backgrounds/new-year-ornate-gold-frame.webp" },
  "new-year-colorful": { src: "/photobooth-backgrounds/new-year-colorful-fireworks.webp" },
};
const PHOTO_FILTERS = [
  { id: "natural", label: "Naturel", css: "none", swatch: "linear-gradient(135deg,#d9a783,#5c7184)" },
  { id: "clean", label: "Net", css: "brightness(1.025) contrast(1.035) saturate(1.035)", swatch: "linear-gradient(135deg,#f2d1b3,#6b91a4)" },
  { id: "portrait", label: "Portrait doux", css: "brightness(1.035) contrast(0.94) saturate(0.96)", swatch: "linear-gradient(135deg,#f3c4a8,#c78391)" },
  { id: "glow", label: "Éclat", css: "brightness(1.055) contrast(0.97) saturate(1.1)", swatch: "linear-gradient(135deg,#ffe4bb,#ef9da5)" },
  { id: "warm", label: "Chaud", css: "sepia(0.1) saturate(1.12) brightness(1.025)", swatch: "linear-gradient(135deg,#f9c46b,#d87055)" },
  { id: "golden", label: "Heure dorée", css: "sepia(0.16) saturate(1.12) brightness(1.025)", swatch: "linear-gradient(135deg,#ffe08a,#d9844c)" },
  { id: "rose", label: "Rosé", css: "sepia(0.08) hue-rotate(325deg) saturate(1.08)", swatch: "linear-gradient(135deg,#f6a9c5,#9062a8)" },
  { id: "cool", label: "Frais", css: "saturate(0.96) hue-rotate(5deg) brightness(1.02)", swatch: "linear-gradient(135deg,#c6e5f1,#637ea8)" },
  { id: "vintage", label: "Vintage", css: "sepia(0.2) contrast(0.96) saturate(0.9)", swatch: "linear-gradient(135deg,#c59b68,#77624d)" },
  { id: "film", label: "Film doux", css: "contrast(1.04) saturate(0.88) brightness(1.015)", swatch: "linear-gradient(135deg,#bd9a74,#394e54)" },
  { id: "matte", label: "Mat", css: "contrast(0.9) brightness(1.035) saturate(0.92)", swatch: "linear-gradient(135deg,#d7b49b,#79878b)" },
  { id: "mono", label: "Noir et blanc doux", css: "grayscale(1) contrast(1.04) brightness(1.025)", swatch: "linear-gradient(135deg,#e4e4e4,#303030)" },
  { id: "cinema", label: "Cinéma", css: "contrast(1.1) saturate(0.9) brightness(0.985)", swatch: "linear-gradient(135deg,#e1b273,#283a56)" },
  { id: "vibrant", label: "Vif", css: "saturate(1.2) contrast(1.035)", swatch: "linear-gradient(135deg,#fb7885,#5c83dd 55%,#5ed5ca)" },
  { id: "party", label: "Fête", css: "saturate(1.24) contrast(1.045)", swatch: "linear-gradient(135deg,#fe6686,#7862e8 55%,#5ed5ca)" },
  { id: "1977", label: "1977", css: "contrast(1.08) saturate(1.18) sepia(0.08)", swatch: "linear-gradient(135deg,#f6bd92,#a75c5e)" },
  { id: "aden", label: "Aden", css: "contrast(0.92) saturate(0.88) sepia(0.16) hue-rotate(335deg)", swatch: "linear-gradient(135deg,#e4c4a4,#718e86)" },
  { id: "brannan", label: "Brannan", css: "contrast(1.18) sepia(0.18) saturate(0.82)", swatch: "linear-gradient(135deg,#d9bd9f,#414b55)" },
  { id: "brooklyn", label: "Brooklyn", css: "contrast(0.9) brightness(1.08) sepia(0.12) saturate(1.08)", swatch: "linear-gradient(135deg,#edc9a7,#657b83)" },
  { id: "clarendon", label: "Clarendon", css: "contrast(1.16) saturate(1.2)", swatch: "linear-gradient(135deg,#f2d0b1,#5278a0)" },
  { id: "earlybird", label: "Earlybird", css: "contrast(0.92) sepia(0.22) saturate(0.88) brightness(1.04)", swatch: "linear-gradient(135deg,#efc498,#956e50)" },
  { id: "gingham", label: "Gingham", css: "brightness(1.05) hue-rotate(350deg) saturate(0.88)", swatch: "linear-gradient(135deg,#e8d0c3,#839ba0)" },
  { id: "hudson", label: "Hudson", css: "brightness(1.06) contrast(0.92) saturate(1.12) hue-rotate(8deg)", swatch: "linear-gradient(135deg,#d8d6d3,#546c94)" },
  { id: "inkwell", label: "Inkwell", css: "grayscale(1) contrast(1.12) brightness(1.04)", swatch: "linear-gradient(135deg,#e5e5e5,#282828)" },
  { id: "kelvin", label: "Kelvin", css: "sepia(0.28) saturate(1.28) contrast(1.08) brightness(1.04)", swatch: "linear-gradient(135deg,#ffdc83,#c45b38)" },
  { id: "lark", label: "Lark", css: "brightness(1.06) saturate(0.82) contrast(0.96)", swatch: "linear-gradient(135deg,#efd4bb,#77909c)" },
  { id: "lofi", label: "Lo-Fi", css: "contrast(1.2) saturate(1.16) brightness(0.98)", swatch: "linear-gradient(135deg,#f0bd95,#334f61)" },
  { id: "maven", label: "Maven", css: "contrast(0.94) saturate(1.08) sepia(0.12) brightness(1.03)", swatch: "linear-gradient(135deg,#ebcdb0,#74817a)" },
  { id: "mayfair", label: "Mayfair", css: "contrast(1.04) saturate(1.12) brightness(1.04)", swatch: "linear-gradient(135deg,#f3d0b8,#8b646e)" },
  { id: "moon", label: "Moon", css: "grayscale(0.9) contrast(1.08) brightness(1.06)", swatch: "linear-gradient(135deg,#e5e3dd,#53606c)" },
  { id: "nashville", label: "Nashville", css: "sepia(0.18) contrast(0.92) saturate(1.12) brightness(1.06)", swatch: "linear-gradient(135deg,#f1d0a6,#6f7381)" },
  { id: "perpetua", label: "Perpetua", css: "contrast(1.02) saturate(1.16) hue-rotate(4deg)", swatch: "linear-gradient(135deg,#e7c7a8,#568b94)" },
  { id: "reyes", label: "Reyes", css: "sepia(0.18) contrast(0.9) brightness(1.08) saturate(0.9)", swatch: "linear-gradient(135deg,#efd4b8,#82908a)" },
  { id: "rise", label: "Rise", css: "brightness(1.06) contrast(0.94) saturate(1.12) sepia(0.08)", swatch: "linear-gradient(135deg,#f5c29f,#a66a69)" },
  { id: "slumber", label: "Slumber", css: "saturate(0.72) brightness(1.06) sepia(0.12)", swatch: "linear-gradient(135deg,#e4c8b5,#7c818e)" },
  { id: "stinson", label: "Stinson", css: "contrast(0.92) saturate(0.9) brightness(1.04) sepia(0.08)", swatch: "linear-gradient(135deg,#e9cdb5,#778286)" },
  { id: "toaster", label: "Toaster", css: "contrast(1.12) sepia(0.12) saturate(1.4) brightness(0.98)", swatch: "linear-gradient(135deg,#f3c07d,#a84638)" },
  { id: "valencia", label: "Valencia", css: "contrast(1.04) saturate(1.1) sepia(0.08) brightness(1.05)", swatch: "linear-gradient(135deg,#f4cba9,#a76e62)" },
  { id: "walden", label: "Walden", css: "brightness(1.08) saturate(0.88) hue-rotate(350deg)", swatch: "linear-gradient(135deg,#f1d3b6,#6b8790)" },
  { id: "willow", label: "Willow", css: "grayscale(0.62) contrast(0.96) brightness(1.06)", swatch: "linear-gradient(135deg,#dcd4c9,#777873)" },
  { id: "xpro2", label: "X-Pro II", css: "contrast(1.18) saturate(1.24) sepia(0.08)", swatch: "linear-gradient(135deg,#f0b999,#345a79)" },
];
const FACE_EFFECTS = [
  { id: null, label: "Aucun", asset: null, anchor: "none" },
  { id: "heart-glasses", label: "Lunettes cœur", asset: "/photobooth-face-effects/heart-glasses.webp", anchor: "eyes" },
  { id: "cat-eye-glasses", label: "Lunettes chic", asset: "/photobooth-face-effects/cat-eye-glasses.webp", anchor: "eyes" },
  { id: "tiara", label: "Diadème", asset: "/photobooth-face-effects/tiara.webp", anchor: "top" },
  { id: "bunny-ears", label: "Oreilles de lapin", asset: "/photobooth-face-effects/bunny-ears.webp", anchor: "top" },
  { id: "puppy-ears", label: "Oreilles de chiot", asset: "/photobooth-face-effects/puppy-ears.webp", anchor: "top" },
  { id: "flower-crown", label: "Couronne de fleurs", asset: "/photobooth-face-effects/flower-crown.webp", anchor: "top" },
  { id: "halo", label: "Halo scintillant", asset: "/photobooth-face-effects/halo.webp", anchor: "top" },
  { id: "devil-horns", label: "Cornes lumineuses", asset: "/photobooth-face-effects/devil-horns.webp", anchor: "top" },
];

function drawFaceEffect(context, faces, width, height, effect, imageCache) {
  if (!effect || !faces?.length) return;
  const definition = FACE_EFFECTS.find((item) => item.id === effect);
  if (!definition?.asset) return;
  let image = imageCache.get(effect);
  if (!image) {
    image = new Image();
    image.src = definition.asset;
    imageCache.set(effect, image);
  }
  if (!image.complete || !image.naturalWidth) return;

  faces.forEach((face) => {
    if (!face || face.length < 455) return;
    const points = face.map(([x, y]) => ({ x: (1 - x) * width, y: y * height }));
    let leftTemple = points[234];
    let rightTemple = points[454];
    if (leftTemple.x > rightTemple.x) [leftTemple, rightTemple] = [rightTemple, leftTemple];
    const faceWidth = Math.hypot(rightTemple.x - leftTemple.x, rightTemple.y - leftTemple.y);
    if (!Number.isFinite(faceWidth) || faceWidth < 24) return;

    const centerX = (leftTemple.x + rightTemple.x) / 2;
    const centerY = (leftTemple.y + rightTemple.y) / 2;
    const angle = Math.atan2(rightTemple.y - leftTemple.y, rightTemple.x - leftTemple.x);
    const cosine = Math.cos(angle);
    const sine = Math.sin(angle);
    const localPoint = (index) => {
      const dx = points[index].x - centerX;
      const dy = points[index].y - centerY;
      return { x: dx * cosine + dy * sine, y: -dx * sine + dy * cosine };
    };

    const eyePoints = [33, 133, 362, 263].map(localPoint);
    const eyesY = eyePoints.reduce((total, point) => total + point.y, 0) / eyePoints.length;
    const anchor = definition.anchor === "eyes" ? eyesY : localPoint(10).y - faceWidth * 0.08;
    const boxSize = faceWidth * (definition.anchor === "eyes" ? 1.22 : 1.42);
    context.save();
    context.translate(centerX, centerY);
    context.rotate(angle);
    context.drawImage(image, -boxSize / 2, anchor - boxSize / 2, boxSize, boxSize);
    context.restore();
  });
}

function openPhotoQueue() {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !window.indexedDB) {
      reject(new Error("Stockage local indisponible"));
      return;
    }
    const request = window.indexedDB.open(PHOTO_QUEUE_DB, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(PHOTO_QUEUE_STORE)) {
        request.result.createObjectStore(PHOTO_QUEUE_STORE, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Impossible d'ouvrir le stockage local"));
  });
}

async function savePhotoLocally(photo) {
  const database = await openPhotoQueue();
  await new Promise((resolve, reject) => {
    const transaction = database.transaction(PHOTO_QUEUE_STORE, "readwrite");
    transaction.objectStore(PHOTO_QUEUE_STORE).put(photo);
    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error);
  });
  database.close();
}

async function getQueuedPhotos(eventId) {
  const database = await openPhotoQueue();
  const photos = await new Promise((resolve, reject) => {
    const request = database.transaction(PHOTO_QUEUE_STORE, "readonly").objectStore(PHOTO_QUEUE_STORE).getAll();
    request.onsuccess = () => resolve(request.result.filter((photo) => photo.eventId === eventId));
    request.onerror = () => reject(request.error);
  });
  database.close();
  return photos;
}

async function removeQueuedPhoto(id) {
  const database = await openPhotoQueue();
  await new Promise((resolve, reject) => {
    const transaction = database.transaction(PHOTO_QUEUE_STORE, "readwrite");
    transaction.objectStore(PHOTO_QUEUE_STORE).delete(id);
    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error);
  });
  database.close();
}

// Liste riche de 200 défis collectifs, drôles et décalés
const FUN_CHALLENGES = [
  "Faites votre meilleure tête de zombie tous ensemble !",
  "Prenez une pose de super-héros au sommet de leur gloire !",
  "Tout le monde doit tirer la langue en même temps !",
  "Faites un énorme câlin collectif serré !",
  "Imitez des statues grecques figées dans le temps !",
  "Faites une tête de surprise totale comme si vous voyiez un fantôme !",
  "Le groupe doit former un grand cœur avec les mains !",
  "Tout le monde doit fermer les yeux et sourire béatement !",
  "Faites semblant d'exploser de rire sans retenue !",
  "Le groupe doit pointer du doigt la personne la plus drôle !",
  "Tout le monde doit lever les bras au ciel en criant 'OUAH' !",
  "Prenez une pose de mannequin de haute couture sur un podium !",
  "Un seul invité fait une grimace horrible, tous les autres gardent un visage hyper sérieux !",
  "Tout le monde doit faire un clin d'œil appuyé à la caméra !",
  "Le groupe doit faire semblant de sauter en l'air !",
  "Faites une pose de rockstar avec des guitares imaginaires enflammées !",
  "Tout le monde doit se cacher les yeux avec les mains !",
  "Faites une pose de méditation zen absolue !",
  "Le groupe doit montrer ses plus beaux sourires ultra-bright !",
  "Faites une pyramide humaine improvisée (sans rien casser !)",
  "Un invité fait l'avion, les autres font les spectateurs ébahis !",
  "Tout le monde doit envoyer un énorme bisou volant vers l'objectif !",
  "Faites semblant de dévorer un gâteau géant imaginaire !",
  "Tout le monde doit se toucher le bout du nez !",
  "Faites une pose de danse disco tout droit venue des années 80 !",
  "Le groupe doit pointer le ciel du doigt tous ensemble !",
  "Tout le monde doit faire des cornes de rockeur avec les doigts !",
  "Faites semblant d'être coincés dans une boîte invisible trop petite !",
  "Le groupe se met en cercle serré et se regarde intensément !",
  "Faites une pose de karatéka prêt à frapper !",
  "Tout le monde doit faire un pouce levé de validation !",
  "Imitez des animaux de la jungle en délire !",
  "Le groupe doit faire semblant de courir à toute vitesse sur place !",
  "Faites une pose de détective qui cherche un indice louche !",
  "Tout le monde doit se tirer les oreilles en grimaçant !",
  "Faites semblant de porter un objet extrêmement lourd qui pèse des tonnes !",
  "Un invité doit porter un autre invité sur son dos ou ses épaules !",
  "Tout le monde fait une grimace en plaçant ses doigts sur ses joues !",
  "Faites une pose de plongeur professionnel sur le point de sauter !",
  "Le groupe doit regarder fixement vers la droite d'un air intrigué !",
  "Faites une tête de premier de la classe bien sage !",
  "Tout le monde fait une tête de méchant de dessin animé !",
  "Le groupe entier fait semblant de dormir debout !",
  "Faites une mine boudeuse de bébé capricieux !",
  "Tout le monde retient sa respiration en gonflant les joues au maximum !",
  "Faites un regard ténébreux de star de cinéma dramatique !",
  "Le groupe simule une peur bleue en se protégeant la tête !",
  "Tout le monde fait un signe de paix (V avec les doigts) lumineux !",
  "Imitez une équipe de football qui vient de marquer en finale !",
  "Faites semblant de jouer aux marionnettes désarticulées !",
  "Le groupe pointe l'objectif du doigt avec autorité !",
  "Tout le monde fait une moue de poisson (duckface exagérée) !",
  "Faites semblant de tenir une conversation ultra secoue-tête !",
  "Le groupe simule un vent glacial en frissonnant de tous ses membres !",
  "Tout le monde lève les mains en l'air en mode 'je m'rends' !",
  "Faites une pose de bodybuilder fier de ses muscles !",
  "Le groupe entier se penche à gauche d'un seul bloc !",
  "Le groupe entier se penche à droite d'un seul bloc !",
  "Faites une tête de savant fou en train de créer une potion magique !",
  "Tout le monde fait un grand sourire forcé et ultra rigide !",
  "Imitez un groupe de touristes éblouis par un monument !",
  "Faites semblant de jouer d'un instrument de musique farfelu (trompette, harpe...)",
  "Tout le monde croise les bras d'un air très mécontent !",
  "Faites semblant de recevoir un énorme coup de vent dans la figure !",
  "Le groupe entier fait une révérence royale de courtoisie !",
  "Tout le monde tire une tête de vaincu fatigué !",
  "Faites une pose d'explorateur perdu dans la jungle avec une loupe invisible !",
  "Le groupe fait un 'High Five' géant vers le centre !",
  "Tout le monde fait semblant d'avoir un fou rire silencieux !",
  "Faites une pose de majorette ou de pom-pom boy en délire !",
  "Imitez des robots en panne de batterie",
  "Le groupe entier fait une grimace asymétrique !",
  "Tout le monde fait semblant de porter des lunettes de soleil de stars !",
  "Faites une pose de flamant rose sur un seul pied (attention à l'équilibre !)",
  "Le groupe entier montre ses muscles avec un air rigolo !",
  "Faites semblant d'être aspirés par un trou noir sur le côté !",
  "Tout le monde fait une tête de paparazzi en train de prendre une photo !",
  "Imitez des chefs cuisiniers en train de goûter un plat trop pimenté !",
  "Le groupe entier fait une ola de joie !",
  "Faites semblant de retenir le plafond qui s'effondre tous ensemble !",
  "Tout le monde fait un clin d'œil avec les deux yeux alternativement !",
  "Faites une pose de défilé militaire complètement loufoque !",
  "Le groupe simule une discussion passionnée sur un sujet invisible !",
  "Tout le monde fait une moue boudeuse trop mignonne !",
  "Faites semblant de jouer au tir à la corde en deux camps !",
  "Imitez des passants surpris par une averse soudaine !",
  "Le groupe entier se cache les yeux, la bouche et les oreilles (les 3 singes sages) !",
  "Faites une pose de torero face à un taureau imaginaire !",
  "Tout le monde fait un sourire de grand timide !",
  "Faites semblant de pousser un mur invisible qui avance vers vous !",
  "Le groupe entier lève son verre imaginaire pour un toast endiablé !",
  "Imitez des skieurs en pleine descente de slalom géant !",
  "Faites une tête de personne qui vient de comprendre une blague nulle !",
  "Tout le monde fait un geste de silence (chut !) très expressif !",
  "Faites une pose de disc-jockey en train de mixer sur des platines !",
  "Le groupe entier fait un signe de ralliement secret de pirates !",
  "Faites semblant d'être des extraterrestres découvrant la Terre !",
  "Tout le monde fait une mine dégoûtée devant un plat immangeable !",
  "Imitez des boxeurs sur un ring prêts à en découdre !",
  "Le groupe entier fait un grand signe de la main pour dire au revoir !",
  "Faites une pose de pianiste virtuose en plein solo enflammé !",
  "Tout le monde fait une tête de zombie affamé de sucreries !",
  "Faites semblant de regarder par le hublot d'un vaisseau spatial !",
  "Le groupe entier fait un sourire ultra bright en montrant toutes ses dents !",
  "Imitez des coureurs du 100 mètres sur la ligne de départ !",
  "Faites une pose de magicien faisant apparaître un lapin !",
  "Tout le monde fait une mine interrogative avec un point d'interrogation imaginaire au-dessus de la tête !",
  "Faites semblant de recevoir un flash de projecteur dans les yeux !",
  "Le groupe entier se met en position de garde-corps protecteur !",
  "Imitez des surfeurs attendant la plus grosse vague de l'été !",
  "Faites une tête de personne très concentrée sur un jeu vidéo difficile !",
  "Tout le monde fait un grand signe de victoire avec les deux mains !",
  "Faites semblant de marcher sur la Lune en apesanteur totale !",
  "Le groupe entier fait une grimace avec les sourcils froncés au maximum !",
  "Imitez des agents secrets en mission ultra confidentielle !",
  "Faites une pose de grand penseur (style Le Penseur de Rodin) !",
  "Tout le monde fait un sourire ultra narquois !",
  "Faites semblant de frimer avec une voiture de sport imaginaire !",
  "Le groupe entier fait un signe de cœur avec les bras au-dessus de la tête !",
  "Imitez des supporters de foot en train de chanter à s'en rompre les cordes vocales !",
  "Faites une tête de personne qui découvre un magnifique cadeau !",
  "Tout le monde fait une mine boudeuse de chaton triste !",
  "Faites semblant de diriger un orchestre symphonique grandiose !",
  "Le groupe entier fait un grand cri de soulagement collectif !",
  "Imitez des touristes perdus avec une carte à l'envers !",
  "Faites une pose de cascadeur prêt à faire une folie !",
  "Tout le monde fait un clin d'œil doublé d'un sourire malicieux !",
  "Faites semblant de respirer l'odeur d'une fleur merveilleuse !",
  "Le groupe entier fait un geste d'encouragement dynamique !",
  "Imitez des marins luttant contre une tempête en mer agitée !",
  "Faites une tête de personne surprise par une bonne nouvelle inattendue !",
  "Tout le monde fait une moue boudeuse de gourmand privé de dessert !",
  "Faites semblant de tenir un parapluie sous une pluie battante !",
  "Le groupe entier fait un signe de 'cool' avec le pouce et l'auriculaire !",
  "Imitez des fashionistas analysant une tenue ridicule !",
  "Faites une pose de portier de grand palace très strict !",
  "Tout le monde fait un sourire forcé de photo de classe obligatoire !",
  "Faites semblant de vous réveiller après une nuit très courte !",
  "Le groupe entier fait un geste d'applaudissements chaleureux !",
  "Imitez des pingouins sur la banquise glissante !",
  "Faites une tête de personne qui a oublié quelque chose d'important !",
  "Tout le monde fait un signe de tête complice et mystérieux !",
  "Faites semblant de jouer au bowling et de faire un strike parfait !",
  "Le groupe entier fait un geste de 'stop' avec la paume de la main !",
  "Imitez des détectives privés observant un suspect à la jumelle !",
  "Faites une pose de star sur un tapis rouge sous les flashs !",
  "Tout le monde fait un sourire ultra éclatant de pub pour dentifrice !",
  "Faites semblant de porter un sac à dos beaucoup trop lourd !",
  "Le groupe entier fait un signe de salut romain ou royal décalé !",
  "Imitez des astronautes dans une capsule spatiale en secousse !",
  "Faites une tête de personne qui attend un bus qui ne vient jamais !",
  "Tout le monde fait une moue boudeuse de chef d'orchestre contrarié !",
  "Faites semblant de faire du hula-hoop avec énergie !",
  "Le groupe entier fait un geste de victoire les poings serrés !",
  "Imitez des personnages de jeux vidéo pixélisés en train de sauter !",
  "Faites une pose de dandy chic avec une canne imaginaire !",
  "Tout le monde fait un clin d'œil théâtral et exagéré !",
  "Faites semblant de soulever un trophée de champion du monde !",
  "Le groupe entier fait un signe de main amical et souriant !",
  "Imitez des chats qui s'étirent paresseusement au soleil !",
  "Faites une tête de personne qui regarde un tour de magie fascinant !",
  "Tout le monde fait un sourire radieux de premier jour de vacances !",
  "Faites semblant de jouer de la batterie dans un concert de rock !",
  "Le groupe entier fait un geste d'étonnement les mains sur les joues !",
  "Imitez des coureurs cyclistes en pleine échappée en montagne !",
  "Faites une pose de modèle photo allongé sur un canapé imaginaire !",
  "Tout le monde fait une mine boudeuse adorable et irrésistible !",
  "Faites semblant de faire du saut à l'élastique en hurlant de rire !",
  "Le groupe entier fait un signe de paix avec les deux mains levées !",
  "Imitez des personnages de western prêts à dégainer !",
  "Faites une tête de personne qui écoute la meilleure blague de sa vie !",
  "Tout le monde fait un sourire mystérieux de Joconde !",
  "Faites semblant de porter une couronne royale un peu trop lourde !",
  "Le groupe entier fait un geste de complicité absolue !",
  "Imitez des plongeurs sous-marins qui font signe que tout va bien (OK) !",
  "Faites une pose de gardien de but prêt à arrêter un penalty décisif !"
];

export default function PhotoboothPage({ params }) {
  const resolvedParams = use(params);
  const eventId = resolvedParams.eventId;

  const videoRef = useRef(null);
  const virtualCanvasRef = useRef(null);
  const faceOverlayCanvasRef = useRef(null);
  const faceLandmarksRef = useRef([]);
  const faceEffectRef = useRef(null);
  const faceEffectImagesRef = useRef(new Map());
  const faceWorkerRef = useRef(null);
  const segmenterWorkerRef = useRef(null);
  const latestMaskRef = useRef(null);
  const inferencePendingRef = useRef(false);

  const [darkMode, setDarkMode] = useState(true);
  const [step, setStep] = useState("live");
  const [flash, setFlash] = useState(false);
  const [countdown, setCountdown] = useState(null);
  const [eventData, setEventData] = useState(null);

  const [selectedFrameNumber, setSelectedFrameNumber] = useState(0);
  const [frameUrl, setFrameUrl] = useState(null);
  const [frameUrls, setFrameUrls] = useState([]);
  const [showFrameSelector, setShowFrameSelector] = useState(false);
  const [selectedVirtualBackground, setSelectedVirtualBackground] = useState(null);
  const [physicalBackdropColor, setPhysicalBackdropColor] = useState("auto");
  const [showBackgroundSelector, setShowBackgroundSelector] = useState(false);
  const [selectedPhotoFilter, setSelectedPhotoFilter] = useState("natural");
  const [showPhotoFilterSelector, setShowPhotoFilterSelector] = useState(false);
  const [filterPanelTab, setFilterPanelTab] = useState("photo");
  const [selectedFaceEffect, setSelectedFaceEffect] = useState(null);
  const [isFaceFilterReady, setIsFaceFilterReady] = useState(false);
  const [faceFilterError, setFaceFilterError] = useState("");
  const [trackedFaceCount, setTrackedFaceCount] = useState(0);
  const isFaceEffectActive = Boolean(selectedFaceEffect);
  const [isLoadingSegmenter, setIsLoadingSegmenter] = useState(false);
  const [isVirtualFrameReady, setIsVirtualFrameReady] = useState(false);
  const [virtualBackgroundError, setVirtualBackgroundError] = useState("");

  const [currentChallenge, setCurrentChallenge] = useState(null);
  const [challengeTimer, setChallengeTimer] = useState(null);

  const [capturedPhotoUrl, setCapturedPhotoUrl] = useState(null);
  const [emailInput, setEmailInput] = useState("");
  const [isSendingEmail, setIsSendingEmail] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isOnline, setIsOnline] = useState(true);

  faceEffectRef.current = selectedFaceEffect;

  useEffect(() => {
    const updateConnection = () => setIsOnline(navigator.onLine);
    updateConnection();
    window.addEventListener('online', updateConnection);
    window.addEventListener('offline', updateConnection);
    return () => {
      window.removeEventListener('online', updateConnection);
      window.removeEventListener('offline', updateConnection);
    };
  }, []);

  const flushPhotoQueue = useCallback(async () => {
    if (!eventId || !navigator.onLine) return;
    try {
      await ensureGuestSession();
      const queuedPhotos = await getQueuedPhotos(eventId);
      for (const queuedPhoto of queuedPhotos) {
        const storageRef = ref(storage, `events/${eventId}/photos/${queuedPhoto.id}.jpg`);
        let uploadError = null;
        for (let attempt = 1; attempt <= 3; attempt += 1) {
          try {
            await uploadBytes(storageRef, queuedPhoto.blob);
            uploadError = null;
            break;
          } catch (error) {
            uploadError = error;
            if (attempt < 3) await new Promise((resolve) => setTimeout(resolve, attempt * 1200));
          }
        }
        if (uploadError) continue;
        const url = await getDownloadURL(storageRef);
        const moderation = await moderateImage(url).catch((error) => ({ allowed: false, error }));
        if (!moderation.allowed) {
          await setDoc(doc(db, "events", eventId, "photos", queuedPhoto.id), {
            url,
            frameNumber: queuedPhoto.frameNumber,
            createdAt: queuedPhoto.createdAt,
            type: "photo",
            moderationStatus: "blocked"
          }, { merge: true });
          await removeQueuedPhoto(queuedPhoto.id);
          continue;
        }
        await setDoc(doc(db, "events", eventId, "photos", queuedPhoto.id), {
          url,
          frameNumber: queuedPhoto.frameNumber,
          createdAt: queuedPhoto.createdAt,
          type: "photo"
        }, { merge: true });
        await removeQueuedPhoto(queuedPhoto.id);
      }
    } catch (error) {
      console.error("Erreur de synchronisation des photos locales:", error);
    }
  }, [eventId]);

  useEffect(() => {
    flushPhotoQueue();
    const handleOnline = () => flushPhotoQueue();
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [flushPhotoQueue]);

  useEffect(() => {
    if (!eventId) return;

    const docRef = doc(db, "events", eventId);

    const unsub = onSnapshot(
      docRef,
      (snap) => {
        if (snap.exists()) {
          setEventData(snap.data());
        } else {
          console.warn("Document inexistant");
        }
      },
      (error) => {
        console.error("Erreur Firestore:", error);
      }
    );

    return () => unsub();
  }, [eventId]);

  useEffect(() => {
    const loadAllFrames = async () => {
      const urls = [{
        number: 27,
        url: '/photobooth-frames/27.png'
      }, {
        number: 28,
        url: '/photobooth-frames/28.png'
      }, {
        number: 29,
        url: '/photobooth-frames/29.png'
      }, {
        number: 30,
        url: '/photobooth-frames/30.png'
      }];

      const storedFrames = await Promise.all(Array.from({ length: 26 }, (_, offset) => {
        const index = offset + 1;
        return getDownloadURL(ref(storage, `photobooth-frames/${index}.png`))
          .then((url) => ({ number: index, url }))
          .catch((error) => {
            console.error(`Cadre ${index} introuvable :`, error);
            return null;
          });
      }));

      urls.push(...storedFrames.filter(Boolean));

      setFrameUrls(urls);
      setFrameUrl(null);
    };

    loadAllFrames();
  }, []);

  useEffect(() => {
    if (selectedFrameNumber === 0) {
      setFrameUrl(null);
      return;
    }

    const selectedFrame = frameUrls.find((frame) => frame.number === selectedFrameNumber);

    if (selectedFrame) {
      setFrameUrl(selectedFrame.url);
    }
  }, [selectedFrameNumber, frameUrls]);

  useEffect(() => {
    let activeStream;
    const startCamera = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: "user",
            aspectRatio: { ideal: 16 / 9 }
          }
        });

        activeStream = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      } catch (err) {
        console.error("Erreur caméra:", err);
      }
    };

    startCamera();
    return () => activeStream?.getTracks().forEach((track) => track.stop());
  }, []);

  useEffect(() => () => {
    segmenterWorkerRef.current?.terminate();
    segmenterWorkerRef.current = null;
  }, []);

  useEffect(() => {
    if (!faceEffectRef.current || !videoRef.current || !faceOverlayCanvasRef.current) return;

    let active = true;
    let animationFrame = 0;
    let lastInferenceAt = 0;
    let inferencePending = false;
    let workerReady = false;
    const video = videoRef.current;
    const overlay = faceOverlayCanvasRef.current;
    const context = overlay.getContext("2d");
    const input = document.createElement("canvas");
    const inputContext = input.getContext("2d", { alpha: false });
    const worker = new Worker(new URL("./face-effects.worker.js", import.meta.url), { type: "module" });
    faceWorkerRef.current = worker;
    setFaceFilterError("");
    setIsFaceFilterReady(false);
    faceLandmarksRef.current = [];
    setTrackedFaceCount(0);

    worker.onmessage = ({ data }) => {
      if (!active) return;
      if (data.type === "ready") {
        workerReady = true;
        setIsFaceFilterReady(true);
      } else if (data.type === "faces") {
        const detectedFaces = data.faces || [];
        const previousFaces = faceLandmarksRef.current;
        faceLandmarksRef.current = detectedFaces.map((face, faceIndex) => {
          const previousFace = previousFaces[faceIndex];
          if (!previousFace || previousFace.length !== face.length) return face;
          return face.map(([x, y, z], pointIndex) => {
            const previousPoint = previousFace[pointIndex];
            if (!previousPoint) return [x, y, z];
            const smoothing = 0.38;
            return [
              previousPoint[0] + (x - previousPoint[0]) * smoothing,
              previousPoint[1] + (y - previousPoint[1]) * smoothing,
              previousPoint[2] + (z - previousPoint[2]) * smoothing,
            ];
          });
        });
        setTrackedFaceCount(detectedFaces.length);
        inferencePending = false;
      } else if (data.type === "error") {
        inferencePending = false;
        setFaceFilterError("Le suivi du visage n’a pas pu démarrer. Vérifie la connexion puis réessaie.");
      }
    };
    worker.onerror = () => {
      if (!active) return;
      inferencePending = false;
      setFaceFilterError("Le suivi du visage est indisponible sur cet appareil.");
    };
    worker.postMessage({ type: "init" });

    const renderFaceEffects = (now) => {
      if (!active) return;
      const viewWidth = overlay.clientWidth || window.innerWidth;
      const viewHeight = overlay.clientHeight || window.innerHeight;
      if (overlay.width !== viewWidth || overlay.height !== viewHeight) {
        overlay.width = viewWidth;
        overlay.height = viewHeight;
      }
      context?.clearRect(0, 0, overlay.width, overlay.height);
      if (context) drawFaceEffect(context, faceLandmarksRef.current, overlay.width, overlay.height, faceEffectRef.current, faceEffectImagesRef.current);

      if (workerReady && video.readyState >= 2 && video.videoWidth && !inferencePending && now - lastInferenceAt >= 100) {
        lastInferenceAt = now;
        const sourceWidth = video.videoWidth;
        const sourceHeight = video.videoHeight;
        const targetAspect = viewWidth / viewHeight;
        const sourceAspect = sourceWidth / sourceHeight;
        let cropX = 0;
        let cropY = 0;
        let cropWidth = sourceWidth;
        let cropHeight = sourceHeight;
        if (sourceAspect > targetAspect) {
          cropWidth = sourceHeight * targetAspect;
          cropX = (sourceWidth - cropWidth) / 2;
        } else {
          cropHeight = sourceWidth / targetAspect;
          cropY = (sourceHeight - cropHeight) / 2;
        }
        const scale = Math.min(1, 640 / Math.max(viewWidth, viewHeight));
        const inputWidth = Math.max(1, Math.round(viewWidth * scale));
        const inputHeight = Math.max(1, Math.round(viewHeight * scale));
        if (input.width !== inputWidth || input.height !== inputHeight) {
          input.width = inputWidth;
          input.height = inputHeight;
        }
        inputContext.drawImage(video, cropX, cropY, cropWidth, cropHeight, 0, 0, inputWidth, inputHeight);
        inferencePending = true;
        createImageBitmap(input)
          .then((bitmap) => {
            if (!active) {
              bitmap.close();
              return;
            }
            worker.postMessage({ type: "frame", bitmap, timestamp: now }, [bitmap]);
          })
          .catch(() => {
            inferencePending = false;
          });
      }
      animationFrame = requestAnimationFrame(renderFaceEffects);
    };

    animationFrame = requestAnimationFrame(renderFaceEffects);
    return () => {
      active = false;
      cancelAnimationFrame(animationFrame);
      worker.terminate();
      if (faceWorkerRef.current === worker) faceWorkerRef.current = null;
      faceLandmarksRef.current = [];
      setTrackedFaceCount(0);
      setIsFaceFilterReady(false);
    };
  }, [isFaceEffectActive]);

  useEffect(() => {
    if (!selectedVirtualBackground || !videoRef.current || !virtualCanvasRef.current) return;

    let animationFrame = 0;
    let lastInferenceAt = 0;
    let lastRenderAt = 0;
    let lastMaskSize = "";
    let smoothedConfidence = null;
    let processedMask = null;
    let previousThumbnail = null;
    let lastBackgroundKey = "";
    let backgroundLoadingId = null;
    const loadedBackdropImages = new Map();
    const video = videoRef.current;
    const output = virtualCanvasRef.current;
    const personCanvas = document.createElement("canvas");
    const alphaCanvas = document.createElement("canvas");
    const maskSourceCanvas = document.createElement("canvas");
    const backdropCanvas = document.createElement("canvas");
    const segmentationInputCanvas = document.createElement("canvas");
    const motionCanvas = document.createElement("canvas");
    const keyFrameCanvas = document.createElement("canvas");
    motionCanvas.width = 32;
    motionCanvas.height = 18;
    const personContext = personCanvas.getContext("2d");
    const outputContext = output.getContext("2d");
    const alphaContext = alphaCanvas.getContext("2d");
    const maskSourceContext = maskSourceCanvas.getContext("2d");
    const backdropContext = backdropCanvas.getContext("2d");
    const motionContext = motionCanvas.getContext("2d", { willReadFrequently: true });
    const segmentationInputContext = segmentationInputCanvas.getContext("2d", { alpha: false });
    const keyFrameContext = keyFrameCanvas.getContext("2d", { willReadFrequently: true, alpha: false });

    const drawCameraCover = (context, targetWidth, targetHeight) => {
      const sourceWidth = video.videoWidth;
      const sourceHeight = video.videoHeight;
      const targetAspect = targetWidth / targetHeight;
      const sourceAspect = sourceWidth / sourceHeight;
      let cropX = 0;
      let cropY = 0;
      let cropWidth = sourceWidth;
      let cropHeight = sourceHeight;
      if (sourceAspect > targetAspect) {
        cropWidth = sourceHeight * targetAspect;
        cropX = (sourceWidth - cropWidth) / 2;
      } else {
        cropHeight = sourceWidth / targetAspect;
        cropY = (sourceHeight - cropHeight) / 2;
      }
      context.drawImage(video, cropX, cropY, cropWidth, cropHeight, 0, 0, targetWidth, targetHeight);
    };

    const drawBackground = (context, width, height, background) => {
      const eventBackdrop = PHOTO_BACKDROP_ASSETS[background];
      if (eventBackdrop) {
        const backdropImage = loadedBackdropImages.get(background);
        if (backdropImage) {
          const targetAspect = width / height;
          const imageAspect = backdropImage.width / backdropImage.height;
          let sx = 0;
          let sy = 0;
          let sw = backdropImage.width;
          let sh = backdropImage.height;
          if (imageAspect > targetAspect) {
            sw = backdropImage.height * targetAspect;
            sx = (backdropImage.width - sw) / 2;
          } else {
            sh = backdropImage.width / targetAspect;
            sy = (backdropImage.height - sh) / 2;
          }
          context.drawImage(backdropImage, sx, sy, sw, sh, 0, 0, width, height);
          if (eventBackdrop.title) {
            context.save();
            context.textAlign = "center";
            context.textBaseline = "middle";
            context.font = `900 ${Math.max(22, width * 0.043)}px Georgia, serif`;
            context.lineJoin = "round";
            context.lineWidth = Math.max(2, width * 0.003);
            context.strokeStyle = "rgba(35, 18, 30, 0.72)";
            context.fillStyle = background === "birthday-pastel" ? "#fff8e9" : "#ffe2a0";
            context.shadowColor = "rgba(0,0,0,0.65)";
            context.shadowBlur = Math.max(8, width * 0.016);
            context.strokeText(eventBackdrop.title, width / 2, height * 0.21, width * 0.86);
            context.fillText(eventBackdrop.title, width / 2, height * 0.21, width * 0.86);
            context.restore();
          }
        } else {
          context.fillStyle = background === "birthday-pastel" ? "#8c587d" : "#10142b";
          context.fillRect(0, 0, width, height);
          if (backgroundLoadingId !== background) {
            backgroundLoadingId = background;
            const image = new Image();
            image.onload = () => {
              loadedBackdropImages.set(background, image);
              backgroundLoadingId = null;
              lastBackgroundKey = "";
            };
            image.src = eventBackdrop.src;
          }
        }
        return;
      }

      const themes = {
        sunset: ["#241044", "#e06b8d", "#ffbd75"],
        gala: ["#071b3d", "#174b8d", "#d8a84e"],
        neon: ["#10051f", "#6e21a8", "#18b9bc"],
        garden: ["#0d382d", "#4e9b71", "#c2d97e"],
      };
      const colors = themes[background] || themes.gala;
      const gradient = context.createLinearGradient(0, 0, width, height);
      gradient.addColorStop(0, colors[0]);
      gradient.addColorStop(0.56, colors[1]);
      gradient.addColorStop(1, colors[2]);
      context.fillStyle = gradient;
      context.fillRect(0, 0, width, height);

      const glow = context.createRadialGradient(width * 0.5, height * 0.3, 0, width * 0.5, height * 0.3, width * 0.65);
      glow.addColorStop(0, "rgba(255,255,255,0.28)");
      glow.addColorStop(1, "rgba(255,255,255,0)");
      context.fillStyle = glow;
      context.fillRect(0, 0, width, height);

      if (background === "gala" || background === "sunset") {
        context.fillStyle = "rgba(255,255,255,0.58)";
        for (let index = 0; index < 34; index += 1) {
          const x = ((index * 173 + 61) % 997) / 997 * width;
          const y = ((index * 97 + 23) % 613) / 613 * height * 0.72;
          const radius = (index % 3 + 1) * Math.max(1, width / 1000);
          context.beginPath();
          context.arc(x, y, radius, 0, Math.PI * 2);
          context.fill();
        }
      }
      context.fillStyle = "rgba(0,0,0,0.16)";
      context.fillRect(0, height * 0.83, width, height * 0.17);
    };

    const renderFrame = (now) => {
      if (video.readyState < 2 || !video.videoWidth || !outputContext) {
        animationFrame = requestAnimationFrame(renderFrame);
        return;
      }

      const viewWidth = output.clientWidth || window.innerWidth;
      const viewHeight = output.clientHeight || window.innerHeight;
      const viewScale = Math.min(1, 960 / Math.max(viewWidth, viewHeight));
      const width = Math.max(1, Math.round(viewWidth * viewScale));
      const height = Math.max(1, Math.round(viewHeight * viewScale));
      if (segmentationInputCanvas.width !== width || segmentationInputCanvas.height !== height) {
        segmentationInputCanvas.width = width;
        segmentationInputCanvas.height = height;
        output.width = width;
        output.height = height;
        personCanvas.width = width;
        personCanvas.height = height;
        lastBackgroundKey = "";
      }
      drawCameraCover(segmentationInputContext, width, height);

      if (!inferencePendingRef.current && segmenterWorkerRef.current && now - lastInferenceAt >= 50) {
        lastInferenceAt = now;
        motionContext.drawImage(segmentationInputCanvas, 0, 0, motionCanvas.width, motionCanvas.height);
        const pixels = motionContext.getImageData(0, 0, motionCanvas.width, motionCanvas.height).data;
        const thumbnail = new Uint8Array(motionCanvas.width * motionCanvas.height);
        let motionScore = 255;
        for (let index = 0; index < thumbnail.length; index += 1) {
          const pixel = index * 4;
          thumbnail[index] = Math.round(pixels[pixel] * 0.299 + pixels[pixel + 1] * 0.587 + pixels[pixel + 2] * 0.114);
        }
        if (previousThumbnail) {
          let totalMotion = 0;
          for (let index = 0; index < thumbnail.length; index += 1) {
            totalMotion += Math.abs(thumbnail[index] - previousThumbnail[index]);
          }
          motionScore = totalMotion / thumbnail.length;
        }
        previousThumbnail = thumbnail;
        inferencePendingRef.current = true;
        createImageBitmap(segmentationInputCanvas)
          .then((bitmap) => {
            if (!segmenterWorkerRef.current) {
              bitmap.close();
              inferencePendingRef.current = false;
              return;
            }
            segmenterWorkerRef.current.postMessage({ type: "frame", bitmap, timestamp: now, motionScore }, [bitmap]);
          })
          .catch((error) => {
            console.warn("Impossible de préparer l’image pour le détourage :", error);
            inferencePendingRef.current = false;
          });
      }

      const backgroundKey = `${selectedVirtualBackground}:${width}x${height}`;
      if (backgroundKey !== lastBackgroundKey) {
        backdropCanvas.width = width;
        backdropCanvas.height = height;
        drawBackground(backdropContext, width, height, selectedVirtualBackground);
        lastBackgroundKey = backgroundKey;
      }

      const incomingMask = latestMaskRef.current;
      if (incomingMask && incomingMask !== processedMask) {
        processedMask = incomingMask;
        const { values, width: maskWidth, height: maskHeight, motionScore } = incomingMask;
        const key = `${maskWidth}x${maskHeight}`;
        if (key !== lastMaskSize) {
          maskSourceCanvas.width = maskWidth;
          maskSourceCanvas.height = maskHeight;
          alphaCanvas.width = maskWidth;
          alphaCanvas.height = maskHeight;
          smoothedConfidence = null;
          lastMaskSize = key;
        }
        if (!smoothedConfidence || smoothedConfidence.length !== values.length) {
          smoothedConfidence = new Float32Array(values);
        } else {
          // On filtre fortement les petites variations quand la personne est immobile,
          // et on suit plus vite le masque quand l’image montre un mouvement réel.
          const previousWeight = motionScore > 2.5 ? 0.08 : 0.68;
          for (let index = 0; index < values.length; index += 1) {
            smoothedConfidence[index] = smoothedConfidence[index] * previousWeight + values[index] * (1 - previousWeight);
          }
        }
        if (physicalBackdropColor !== "auto") {
          if (keyFrameCanvas.width !== maskWidth || keyFrameCanvas.height !== maskHeight) {
            keyFrameCanvas.width = maskWidth;
            keyFrameCanvas.height = maskHeight;
          }
          keyFrameContext.drawImage(segmentationInputCanvas, 0, 0, maskWidth, maskHeight);
        }
        const keyFramePixels = physicalBackdropColor === "auto"
          ? null
          : keyFrameContext.getImageData(0, 0, maskWidth, maskHeight).data;
        const smooth = (value, low, high) => {
          const t = Math.max(0, Math.min(1, (value - low) / (high - low)));
          return t * t * (3 - 2 * t);
        };
        const maskImage = new ImageData(maskWidth, maskHeight);
        for (let index = 0; index < smoothedConfidence.length; index += 1) {
          const pixel = index * 4;
          maskImage.data[pixel] = 255;
          maskImage.data[pixel + 1] = 255;
          maskImage.data[pixel + 2] = 255;
          const rawConfidence = smoothedConfidence[index];
          const confidence = Math.max(0, Math.min(1, (rawConfidence - 0.28) / 0.5));
          let keyedBackground = 0;
          if (keyFramePixels) {
            const red = keyFramePixels[pixel];
            const green = keyFramePixels[pixel + 1];
            const blue = keyFramePixels[pixel + 2];
            if (physicalBackdropColor === "white") {
              const minChannel = Math.min(red, green, blue);
              const spread = Math.max(red, green, blue) - minChannel;
              keyedBackground = smooth(minChannel, 145, 220) * (1 - smooth(spread, 28, 72));
            } else if (physicalBackdropColor === "green") {
              keyedBackground = smooth(Math.min(green - red, green - blue), 18, 74) * smooth(green, 65, 130);
            } else if (physicalBackdropColor === "blue") {
              keyedBackground = smooth(Math.min(blue - red, blue - green), 16, 70) * smooth(blue, 65, 130);
            }
            // L’IA protège les zones qu’elle reconnaît nettement comme faisant partie de la personne.
            const personProtection = smooth(rawConfidence, 0.42, 0.88);
            keyedBackground *= 1 - personProtection * 0.94;
          }
          const featheredConfidence = confidence * confidence * (3 - 2 * confidence) * (1 - keyedBackground);
          maskImage.data[pixel + 3] = Math.round(featheredConfidence * 255);
        }
        maskSourceContext.putImageData(maskImage, 0, 0);
        alphaContext.clearRect(0, 0, alphaCanvas.width, alphaCanvas.height);
        alphaContext.save();
        alphaContext.translate(alphaCanvas.width, 0);
        alphaContext.scale(-1, 1);
        alphaContext.imageSmoothingEnabled = true;
        alphaContext.filter = "blur(1px)";
        alphaContext.drawImage(maskSourceCanvas, 0, 0);
        alphaContext.restore();
        setIsVirtualFrameReady(true);
      }

      if (processedMask && now - lastRenderAt >= 50) {
        lastRenderAt = now;
        outputContext.clearRect(0, 0, width, height);
        outputContext.drawImage(backdropCanvas, 0, 0);
        personContext.save();
        personContext.clearRect(0, 0, width, height);
        personContext.translate(width, 0);
        personContext.scale(-1, 1);
        personContext.drawImage(segmentationInputCanvas, 0, 0, width, height);
        personContext.restore();
        personContext.globalCompositeOperation = "destination-in";
        personContext.drawImage(alphaCanvas, 0, 0, width, height);
        personContext.globalCompositeOperation = "source-over";
        outputContext.drawImage(personCanvas, 0, 0);
      }
      animationFrame = requestAnimationFrame(renderFrame);
    };

    animationFrame = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(animationFrame);
  }, [selectedVirtualBackground, physicalBackdropColor]);

  const toggleFullScreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch((error) => {
        console.log(error);
      });
    } else {
      document.exitFullscreen();
    }
  };

  const startPhotoProcess = () => {
    if (!navigator.onLine || !isOnline) {
      alert("Connexion internet indisponible. La photo n'a pas été prise.");
      return;
    }
    if (selectedFaceEffect && !isFaceFilterReady) {
      alert("L’effet visage est en cours de chargement. Réessaie dans un instant.");
      return;
    }
    let timeLeft = 10;

    setCountdown(timeLeft);

    const timer = setInterval(() => {
      timeLeft -= 1;

      if (timeLeft > 0) {
        setCountdown(timeLeft);
      } else {
        clearInterval(timer);
        setCountdown(null);
        capturePhoto();
      }
    }, 1000);
  };

  const startChallengeProcess = () => {
    if (!navigator.onLine || !isOnline) {
      alert("Connexion internet indisponible. La photo n'a pas été prise.");
      return;
    }
    if (selectedFaceEffect && !isFaceFilterReady) {
      alert("L’effet visage est en cours de chargement. Réessaie dans un instant.");
      return;
    }
    const randomIndex = crypto.getRandomValues(new Uint32Array(1))[0] % FUN_CHALLENGES.length;
    setCurrentChallenge(FUN_CHALLENGES[randomIndex]);

    let timeLeft = 15;
    setChallengeTimer(timeLeft);

    const timer = setInterval(() => {
      timeLeft -= 1;

      if (timeLeft > 0) {
        setChallengeTimer(timeLeft);
      } else {
        clearInterval(timer);
        setChallengeTimer(null);
        setCurrentChallenge(null);
        capturePhoto();
      }
    }, 1000);
  };

  const loadImage = (src) => {
    return new Promise((resolve) => {
      const img = new Image();

      img.crossOrigin = "anonymous";
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  };

  const chooseVirtualBackground = async (background) => {
    setVirtualBackgroundError("");
    if (background && background === selectedVirtualBackground) {
      setShowBackgroundSelector(false);
      return;
    }
    if (!background) {
      setShowBackgroundSelector(false);
      setIsVirtualFrameReady(false);
      latestMaskRef.current = null;
      setSelectedVirtualBackground(null);
      return;
    }
    setIsVirtualFrameReady(false);
    latestMaskRef.current = null;
    if (segmenterWorkerRef.current) {
      setShowBackgroundSelector(false);
      setSelectedVirtualBackground(background);
      return;
    }

    setIsLoadingSegmenter(true);
    try {
      const worker = new Worker(new URL("./virtual-background.worker.js", import.meta.url), { type: "module" });
      segmenterWorkerRef.current = worker;
      await new Promise((resolve, reject) => {
        worker.onmessage = ({ data }) => {
          if (data.type === "ready") {
            resolve();
          } else if (data.type === "mask") {
            latestMaskRef.current = {
              width: data.width,
              height: data.height,
              motionScore: data.motionScore,
              values: new Float32Array(data.values),
            };
            inferencePendingRef.current = false;
          } else if (data.type === "error") {
            inferencePendingRef.current = false;
            reject(new Error(data.message));
          }
        };
        worker.onerror = (error) => reject(error);
        worker.postMessage({ type: "init" });
      });
      setShowBackgroundSelector(false);
      setSelectedVirtualBackground(background);
    } catch (error) {
      console.error("Impossible d'activer le fond virtuel :", error);
      setVirtualBackgroundError("Le fond virtuel n’a pas pu se charger. Vérifie la connexion puis réessaie.");
      segmenterWorkerRef.current?.terminate();
      segmenterWorkerRef.current = null;
      latestMaskRef.current = null;
      inferencePendingRef.current = false;
      setSelectedVirtualBackground(null);
      setIsVirtualFrameReady(false);
    } finally {
      setIsLoadingSegmenter(false);
    }
  };

  const capturePhoto = async () => {
    if (!navigator.onLine || !isOnline) {
      setCountdown(null);
      setChallengeTimer(null);
      setCurrentChallenge(null);
      alert("Connexion internet perdue. La photo n'a pas été prise.");
      return;
    }
    if (selectedVirtualBackground && !isVirtualFrameReady) {
      alert("Le fond virtuel est en préparation. Attends un instant puis réessaie.");
      return;
    }
    if (selectedFaceEffect && !isFaceFilterReady) {
      alert("L’effet visage est en cours de chargement. Attends un instant puis réessaie.");
      return;
    }

    // Flash écran : sur mobile, la lumière blanche doit apparaître avant la
    // capture pour éclairer le visage avec la caméra frontale.
    setFlash(true);
    await new Promise((resolve) => setTimeout(resolve, 2000));

    const video = videoRef.current;

    if (!video || !video.videoWidth || !video.videoHeight) {
      setFlash(false);
      return;
    }

    const canvas = document.createElement("canvas");

    const virtualCanvas = virtualCanvasRef.current;
    const faceOverlay = faceOverlayCanvasRef.current;
    const hasVirtualBackground = Boolean(selectedVirtualBackground && virtualCanvas?.width && virtualCanvas?.height);
    const useFaceViewport = Boolean(selectedFaceEffect && !hasVirtualBackground && faceOverlay?.width && faceOverlay?.height);
    canvas.width = hasVirtualBackground ? virtualCanvas.width : useFaceViewport ? faceOverlay.width : video.videoWidth;
    canvas.height = hasVirtualBackground ? virtualCanvas.height : useFaceViewport ? faceOverlay.height : video.videoHeight;

    const ctx = canvas.getContext("2d");

    if (!ctx) return;

    const photoSource = hasVirtualBackground ? virtualCanvas : video;

    // Le retour caméra avant est inversé pour suivre le mouvement de la personne.
    // Le canevas du fond virtuel est déjà miroir ; la vidéo brute doit l’être ici.
    const activePhotoFilter = PHOTO_FILTERS.find((filter) => filter.id === selectedPhotoFilter);
    ctx.filter = selectedPhotoFilter === "natural"
        ? hasVirtualBackground
          ? "brightness(1.12) contrast(1.04) saturate(1.06)"
          : "brightness(4) contrast(1) saturate(1.1)"
        : activePhotoFilter?.css || "none";
    if (useFaceViewport) {
      const sourceAspect = video.videoWidth / video.videoHeight;
      const targetAspect = canvas.width / canvas.height;
      let cropX = 0;
      let cropY = 0;
      let cropWidth = video.videoWidth;
      let cropHeight = video.videoHeight;
      if (sourceAspect > targetAspect) {
        cropWidth = video.videoHeight * targetAspect;
        cropX = (video.videoWidth - cropWidth) / 2;
      } else {
        cropHeight = video.videoWidth / targetAspect;
        cropY = (video.videoHeight - cropHeight) / 2;
      }
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(video, cropX, cropY, cropWidth, cropHeight, 0, 0, canvas.width, canvas.height);
    } else if (!hasVirtualBackground) {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(photoSource, 0, 0, canvas.width, canvas.height);
    } else {
      ctx.drawImage(photoSource, 0, 0, canvas.width, canvas.height);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.filter = "none";
    setFlash(false);

    if (selectedFaceEffect) {
      drawFaceEffect(ctx, faceLandmarksRef.current, canvas.width, canvas.height, selectedFaceEffect, faceEffectImagesRef.current);
    }

    if (frameUrl) {
      const img = await loadImage(frameUrl);

      if (img) {
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      }
    }

    canvas.toBlob(async (blob) => {
      if (!blob) return;

      setIsUploading(true);
      try {
        await ensureGuestSession();
        const photoId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        await savePhotoLocally({
          id: photoId,
          eventId,
          blob,
          frameNumber: selectedFrameNumber,
          createdAt: new Date()
        });

        const fileName = `events/${eventId}/photos/${photoId}.jpg`;
        const storageRef = ref(storage, fileName);

        let uploadError = null;
        for (let attempt = 1; attempt <= 3; attempt += 1) {
          if (!navigator.onLine) {
            uploadError = new Error("Connexion internet perdue");
            break;
          }
          try {
            await uploadBytes(storageRef, blob);
            uploadError = null;
            break;
          } catch (error) {
            uploadError = error;
            if (attempt < 3) {
              await new Promise((resolve) => setTimeout(resolve, attempt * 1200));
            }
          }
        }
        if (uploadError) throw uploadError;

        const url = await getDownloadURL(storageRef);

        const moderation = await moderateImage(url);
        if (!moderation.allowed) {
          await setDoc(doc(db, "events", eventId, "photos", photoId), {
            url,
            frameNumber: selectedFrameNumber,
            createdAt: serverTimestamp(),
            type: "photo",
            moderationStatus: "blocked"
          });
          await removeQueuedPhoto(photoId);
          setStep("live");
          alert("La photo a été mise en attente pour vérification automatique. Elle n’est pas visible dans la galerie.");
          return;
        }
        setCapturedPhotoUrl(url);

        await setDoc(doc(db, "events", eventId, "photos", photoId), {
          url,
          frameNumber: selectedFrameNumber,
          createdAt: serverTimestamp(),
          type: "photo",
          moderationStatus: "approved"
        });
        await removeQueuedPhoto(photoId);

        setStep("captured");

        setTimeout(() => {
          setStep("email-choice");
        }, 2500);

      } catch (error) {
        console.error("Erreur upload:", error);
        setStep("live");
        alert("La photo n'a pas pu être enregistrée. Vérifie la connexion puis réessaie.");
      } finally {
        setIsUploading(false);
      }
    }, "image/jpeg");
  };

  const handleSendEmail = async (e) => {
    e.preventDefault();
    if (!emailInput) return;
    setIsSendingEmail(true);

    try {
      const user = await ensureGuestSession();
      const idToken = await user.getIdToken();
      const response = await fetch('/api/send-photobooth-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
        body: JSON.stringify({ email: emailInput, photoUrl: capturedPhotoUrl, eventId }),
      });

      if (!response.ok) {
        throw new Error("Erreur lors de l'envoi de l'e-mail");
      }

      setStep("sent");
      setTimeout(() => resetPhotobooth(), 3500);
    } catch (err) {
      console.error("Erreur envoi email:", err);
      alert("Erreur lors de l'envoi de l'e-mail.");
      setIsSendingEmail(false);
    }
  };

  const resetPhotobooth = () => {
    setCapturedPhotoUrl(null);
    setEmailInput("");
    setIsSendingEmail(false);
    setStep("live");
  };

  return (
    <main className={`fixed inset-0 flex flex-col items-center justify-center font-sans overflow-hidden transition-colors duration-300 ${
      darkMode 
        ? 'bg-[#0f071e] text-slate-100 selection:bg-[#D080A0] selection:text-white' 
        : 'bg-[#f4f4f6] text-slate-900 selection:bg-[#D080A0] selection:text-white'
    }`}>
      
      {/* BOUTON SWITCH MODE CLAIR / SOMBRE (FIXÉ EN HAUT À DROITE) */}
      <button 
        onClick={() => setDarkMode(!darkMode)}
        className={`absolute top-6 right-6 z-[10000] flex items-center gap-2 px-4 py-2 rounded-full text-xs font-bold transition-all shadow-md border cursor-pointer ${
          darkMode 
            ? 'bg-white/10 text-[#D080A0] border-white/20 hover:bg-white/20' 
            : 'bg-[#eaeaea] text-slate-700 border-slate-300 hover:bg-[#dedede]'
        }`}
        aria-label="Changer le mode d'affichage"
      >
        {darkMode ? <Sun size={15} /> : <Moon size={15} />}
        <span>{darkMode ? "Mode Clair" : "Mode Sombre"}</span>
      </button>

      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        style={{ filter: PHOTO_FILTERS.find((filter) => filter.id === selectedPhotoFilter)?.css || "none" }}
        className={`absolute inset-0 w-full h-full object-cover -scale-x-100 z-0 ${(selectedVirtualBackground && isVirtualFrameReady) || (step !== 'live' && countdown === null && challengeTimer === null) ? 'hidden' : ''}`}
      />
      <canvas
        ref={virtualCanvasRef}
        aria-label="Aperçu de la caméra avec fond virtuel"
        style={{ filter: PHOTO_FILTERS.find((filter) => filter.id === selectedPhotoFilter)?.css || "none" }}
        className={`absolute inset-0 w-full h-full object-fill z-0 ${!selectedVirtualBackground || !isVirtualFrameReady || (step !== 'live' && countdown === null && challengeTimer === null) ? 'hidden' : ''}`}
      />
      <canvas
        ref={faceOverlayCanvasRef}
        aria-label="Effet visage suivi par la caméra"
        className={`absolute inset-0 z-[5] h-full w-full pointer-events-none ${!selectedFaceEffect || step !== 'live' || flash ? 'hidden' : ''}`}
      />

      {/* OVERLAY MODE CLAIR POUR LISIBILITÉ DU FLUX VIDÉO SI NÉCESSAIRE */}
      {!darkMode && step === 'live' && countdown === null && challengeTimer === null && (
        <div className="absolute inset-0 bg-slate-200/10 pointer-events-none z-0" />
      )}

      {frameUrl && step === 'live' && (
        <img
          key={frameUrl}
          src={frameUrl}
          className="absolute inset-0 w-full h-full object-cover pointer-events-none z-10"
          alt="Cadre"
        />
      )}

      {step === 'live' && countdown === null && challengeTimer === null && !flash && (
        <div className="absolute top-16 inset-x-4 z-40 flex justify-center pointer-events-none">
          <div className="max-w-[520px] rounded-full border border-[#D080A0] bg-black/70 px-4 py-2 text-center text-[10px] font-black uppercase tracking-wider text-[#D080A0] shadow-lg backdrop-blur-md md:text-xs">
            Pour une photo plus lumineuse : désactivez la luminosité automatique et mettez l’écran au maximum.
          </div>
        </div>
      )}

      {step === 'captured' && (
        <div className={`absolute inset-0 z-50 flex items-center justify-center backdrop-blur-md animate-in zoom-in duration-300 ${
          darkMode ? 'bg-[#0f071e]/90' : 'bg-[#f4f4f6]/90'
        }`}>
          <div className="bg-gradient-to-r from-[#D080A0] via-[#D080A0] to-[#D080A0] p-1 rounded-[36px] shadow-[0_0_50px_rgba(208,128,160,0.4)]">
            <div className={`border p-10 rounded-[34px] text-center ${
              darkMode ? 'bg-[#170c2c]/95 border-white/10 text-white' : 'bg-[#eaeaea]/95 border-slate-300 text-slate-900'
            }`}>
              <h2 className="text-4xl font-black italic uppercase tracking-tight mb-2 bg-gradient-to-r from-[#D080A0] via-[#D080A0] to-[#D080A0] bg-clip-text text-transparent">
                ✨ C&apos;est dans la boîte !
              </h2>
              <p className={`text-xs font-black uppercase tracking-widest ${darkMode ? 'text-[#D080A0]' : 'text-[#D080A0]'}`}>Préparation des options...</p>
            </div>
          </div>
        </div>
      )}

      {step === 'email-choice' && (
        <div className={`absolute inset-0 z-50 flex items-center justify-center backdrop-blur-md p-6 animate-in fade-in ${
          darkMode ? 'bg-[#0f071e]/90' : 'bg-[#f4f4f6]/90'
        }`}>
          <div className={`w-full max-w-md border p-8 rounded-[40px] text-center shadow-[0_25px_60px_rgba(0,0,0,0.7)] backdrop-blur-2xl ${
            darkMode ? 'bg-[#170c2c]/90 border-white/15 text-white' : 'bg-[#eaeaea]/95 border-slate-300 text-slate-900'
          }`}>
            {capturedPhotoUrl && (
              <img src={capturedPhotoUrl} alt="Aperçu" className={`w-full rounded-2xl mb-6 object-cover aspect-video shadow-lg border ${darkMode ? 'border-white/10' : 'border-slate-300'}`} />
            )}
            <h3 className={`text-2xl font-black italic uppercase mb-6 tracking-tight ${darkMode ? 'text-white' : 'text-slate-900'}`}>
              Voulez-vous recevoir une copie par mail ?
            </h3>

            <div className="grid grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => setStep('email-input')}
                className="bg-gradient-to-r from-[#D080A0] to-[#D080A0] hover:from-[#D080A0] hover:to-[#D080A0] text-white py-4 rounded-2xl font-black uppercase text-xs tracking-widest shadow-[0_0_20px_rgba(208,128,160,0.4)] transition-all cursor-pointer border border-[#D080A0] active:scale-95"
              >
                Oui
              </button>
              <button
                type="button"
                onClick={resetPhotobooth}
                className={`py-4 rounded-2xl font-black uppercase text-xs tracking-widest border transition-all cursor-pointer backdrop-blur-md active:scale-95 ${
                  darkMode ? 'bg-white/10 hover:bg-white/20 text-white border-white/15' : 'bg-[#dedede] hover:bg-[#d4d4d4] text-slate-800 border-slate-300'
                }`}
              >
                Non
              </button>
            </div>
          </div>
        </div>
      )}

      {step === 'email-input' && (
        <div className={`absolute inset-0 z-50 flex items-center justify-center backdrop-blur-md p-6 animate-in fade-in ${
          darkMode ? 'bg-[#0f071e]/90' : 'bg-[#f4f4f6]/90'
        }`}>
          <div className={`w-full max-w-md border p-8 rounded-[40px] shadow-[0_25px_60px_rgba(0,0,0,0.7)] backdrop-blur-2xl ${
            darkMode ? 'bg-[#170c2c]/90 border-white/15 text-white' : 'bg-[#eaeaea]/95 border-slate-300 text-slate-900'
          }`}>
            <h3 className={`text-2xl font-black italic uppercase mb-2 tracking-tight text-center ${darkMode ? 'text-white' : 'text-slate-900'}`}>
              Votre adresse mail
            </h3>
            <p className={`text-[10px] font-black uppercase tracking-widest text-center mb-6 ${darkMode ? 'text-[#D080A0]' : 'text-[#D080A0]'}`}>Pour recevoir votre souvenir photo</p>

            <form onSubmit={handleSendEmail} className="space-y-4">
              <div className="relative">
                <input
                  type="email"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="votre@email.com"
                  required
                  autoFocus
                  className={`w-full p-4 rounded-2xl text-xs font-bold outline-none transition-all border ${
                    darkMode 
                      ? 'bg-white/10 border-white/20 text-white placeholder:text-white/40 focus:border-[#D080A0]' 
                      : 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400 focus:border-[#D080A0]'
                  }`}
                />
                <Mail size={18} className="absolute right-4 top-4 text-[#D080A0]" />
              </div>

              <button
                type="submit"
                disabled={isSendingEmail}
                className="w-full bg-gradient-to-r from-[#D080A0] via-[#D080A0] to-[#D080A0] hover:from-[#D080A0] hover:to-[#D080A0] text-white py-4 rounded-2xl font-black uppercase text-xs tracking-widest shadow-[0_0_20px_rgba(208,128,160,0.4)] transition-all flex items-center justify-center gap-2 cursor-pointer border border-[#D080A0] active:scale-95 disabled:opacity-50"
              >
                {isSendingEmail ? "Envoi en cours..." : <>Valider l&apos;envoi <ArrowRight size={16} /></>}
              </button>

              <button
                type="button"
                onClick={resetPhotobooth}
                className={`w-full py-2 text-[10px] font-black uppercase tracking-widest transition-all cursor-pointer ${
                  darkMode ? 'text-white/50 hover:text-white' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                Annuler / Recommencer
              </button>
            </form>
          </div>
        </div>
      )}

      {step === 'sent' && (
        <div className={`absolute inset-0 z-50 flex items-center justify-center backdrop-blur-md text-center animate-in zoom-in duration-300 ${
          darkMode ? 'bg-[#0f071e]/90' : 'bg-[#f4f4f6]/90'
        }`}>
          <div className={`border p-10 rounded-[40px] max-w-md w-full mx-4 shadow-[0_25px_60px_rgba(0,0,0,0.7)] backdrop-blur-2xl ${
            darkMode ? 'bg-[#170c2c]/90 border-white/15 text-white' : 'bg-[#eaeaea]/95 border-slate-300 text-slate-900'
          }`}>
            <div className="inline-flex p-4 bg-[#D080A0] text-[#D080A0] rounded-full mb-4 border border-[#D080A0] shadow-[0_0_20px_rgba(16,185,129,0.3)]">
              <CheckCircle2 size={48} />
            </div>
            <h3 className={`text-2xl font-black italic uppercase tracking-tighter mb-2 ${darkMode ? 'text-white' : 'text-slate-900'}`}>
              E-mail bien envoyé !
            </h3>
            <p className={`text-xs font-black uppercase tracking-widest mb-4 ${darkMode ? 'text-[#D080A0]' : 'text-[#D080A0]'}`}>
              Pensez à vérifier vos spams si vous ne le recevez pas.
            </p>
            <p className={`text-[10px] font-black uppercase tracking-widest ${darkMode ? 'text-white/40' : 'text-slate-500'}`}>
              Retour automatique au photobooth...
            </p>
          </div>
        </div>
      )}

      {step === 'live' && (
        <>
          <div className="absolute bottom-10 left-4 z-[9999] pointer-events-auto flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setShowFrameSelector(false);
                setShowPhotoFilterSelector(false);
                setShowBackgroundSelector(!showBackgroundSelector);
              }}
              disabled={isLoadingSegmenter}
              aria-label="Choisir un fond virtuel"
              className={`flex items-center gap-2 rounded-full px-4 py-3 text-sm font-black uppercase tracking-wider backdrop-blur-xl transition-all cursor-pointer shadow-xl active:scale-95 border disabled:opacity-60 ${
                darkMode
                  ? 'bg-white/10 hover:bg-white/25 text-white border-white/20 hover:border-[#D080A0]'
                  : 'bg-[#eaeaea] hover:bg-[#dedede] text-slate-800 border-slate-300 hover:border-[#D080A0]'
              }`}
            >
              <Sparkles size={20} className="text-[#D080A0]" />
              <span className="hidden sm:inline">{isLoadingSegmenter ? "Chargement…" : "Fond virtuel"}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setShowBackgroundSelector(false);
                setShowPhotoFilterSelector(false);
                setShowFrameSelector(!showFrameSelector);
              }}
              aria-label="Choisir un cadre"
              className={`flex items-center gap-2 rounded-full px-4 py-3 text-sm font-black uppercase tracking-wider backdrop-blur-xl transition-all cursor-pointer shadow-xl active:scale-95 border ${
                darkMode 
                  ? 'bg-white/10 hover:bg-white/25 text-white border-white/20 hover:border-[#D080A0]' 
                  : 'bg-[#eaeaea] hover:bg-[#dedede] text-slate-800 border-slate-300 hover:border-[#D080A0]'
              }`}
            >
              <Images size={20} className="text-[#D080A0]" />
              <span className="hidden sm:inline">Cadres</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setShowBackgroundSelector(false);
                setShowFrameSelector(false);
                setFilterPanelTab("photo");
                setShowPhotoFilterSelector(!showPhotoFilterSelector);
              }}
              aria-label="Choisir un filtre photo"
              className={`flex items-center gap-2 rounded-full px-4 py-3 text-sm font-black uppercase tracking-wider backdrop-blur-xl transition-all cursor-pointer shadow-xl active:scale-95 border ${
                darkMode
                  ? 'bg-white/10 hover:bg-white/25 text-white border-white/20 hover:border-[#D080A0]'
                  : 'bg-[#eaeaea] hover:bg-[#dedede] text-slate-800 border-slate-300 hover:border-[#D080A0]'
              }`}
            >
              <SlidersHorizontal size={20} className="text-[#D080A0]" />
              <span className="hidden sm:inline">Filtres</span>
            </button>
          </div>

          {showPhotoFilterSelector && (
            <div className="absolute bottom-28 left-4 z-[9999] pointer-events-auto w-[min(420px,calc(100vw-2rem))] max-h-[min(70vh,680px)] overflow-y-auto">
              <div className={`rounded-3xl border p-4 shadow-[0_20px_50px_rgba(0,0,0,0.8)] backdrop-blur-2xl ${
                darkMode ? 'bg-[#170c2c]/95 border-white/20 text-white' : 'bg-[#eaeaea]/95 border-slate-300 text-slate-900'
              }`}>
                <div className="mb-3 flex rounded-xl border border-white/15 bg-black/15 p-1" role="tablist" aria-label="Type de filtre">
                  {[{ id: "photo", label: "Filtres photo" }, { id: "face", label: "Effets visage" }].map((tab) => (
                    <button key={tab.id} type="button" role="tab" aria-selected={filterPanelTab === tab.id}
                      onClick={() => setFilterPanelTab(tab.id)}
                      className={`flex-1 rounded-lg px-3 py-2 text-xs font-black transition-colors ${filterPanelTab === tab.id ? "bg-[#D080A0] text-[#170c2c]" : "opacity-80 hover:opacity-100"}`}>
                      {tab.label}
                    </button>
                  ))}
                </div>
                {filterPanelTab === "photo" ? (
                  <>
                    <p className="mb-3 text-xs font-black uppercase tracking-widest text-[#D080A0]">Styles et filtres couleur</p>
                    <div className="grid grid-cols-2 gap-2">
                      {PHOTO_FILTERS.map((filter) => (
                        <button key={filter.id} type="button" onClick={() => setSelectedPhotoFilter(filter.id)}
                          aria-pressed={selectedPhotoFilter === filter.id}
                          className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-bold transition-all active:scale-95 ${selectedPhotoFilter === filter.id ? "border-[#D080A0] bg-[#D080A0]/20 ring-1 ring-[#D080A0]" : "border-white/20 hover:border-[#D080A0]"}`}>
                          <span className="h-7 w-7 shrink-0 rounded-full border border-white/30" style={{ background: filter.swatch }} />
                          {filter.label}
                        </button>
                      ))}
                    </div>
                    <p className="mt-3 text-[11px] opacity-75">Inspirés des rendus photo classiques, ils s’appliquent à l’aperçu et à la photo.</p>
                  </>
                ) : (
                  <>
                    <p className="mb-3 text-xs font-black uppercase tracking-widest text-[#D080A0]">Lentilles suivies par le visage</p>
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                      {FACE_EFFECTS.map((effect) => (
                        <button key={effect.id || "no-face-effect"} type="button"
                          onClick={() => { setSelectedFaceEffect(effect.id); setFaceFilterError(""); }}
                          aria-pressed={selectedFaceEffect === effect.id}
                          className={`flex min-h-[86px] flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2 text-center text-[11px] font-bold transition-all active:scale-95 ${selectedFaceEffect === effect.id ? "border-[#D080A0] bg-[#D080A0]/20 ring-1 ring-[#D080A0]" : "border-white/20 hover:border-[#D080A0]"}`}>
                          {effect.asset ? <img src={effect.asset} alt="" className="h-12 w-full object-contain" /> : <span className="flex h-12 items-center text-2xl">×</span>}
                          {effect.label}
                        </button>
                      ))}
                    </div>
                    {selectedFaceEffect && !isFaceFilterReady && !faceFilterError && <p className="mt-3 text-[11px] opacity-75">Chargement du suivi visage…</p>}
                    {selectedFaceEffect && isFaceFilterReady && !trackedFaceCount && <p className="mt-3 text-[11px] opacity-75">Place ton visage devant la caméra pour voir l’effet.</p>}
                    {faceFilterError && <p role="alert" className="mt-3 text-xs text-pink-300">{faceFilterError}</p>}
                    <p className="mt-3 text-[11px] opacity-75">Les accessoires sont des autocollants AR qui suivent la position et l’inclinaison du visage.</p>
                  </>
                )}
              </div>
            </div>
          )}

          {showBackgroundSelector && (
            <div className="absolute bottom-28 left-4 z-[9999] pointer-events-auto w-[min(360px,calc(100vw-2rem))] max-h-[min(70vh,680px)] overflow-y-auto">
              <div className={`rounded-3xl border p-4 shadow-[0_20px_50px_rgba(0,0,0,0.8)] backdrop-blur-2xl ${
                darkMode ? 'bg-[#170c2c]/95 border-white/20 text-white' : 'bg-[#eaeaea]/95 border-slate-300 text-slate-900'
              }`}>
                <p className="mb-3 text-xs font-black uppercase tracking-widest text-[#D080A0]">Choisir un fond</p>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: null, label: "Caméra normale", style: "linear-gradient(135deg,#24212b,#6f6878)" },
                    { id: "gala", label: "Soirée gala", style: "linear-gradient(135deg,#071b3d,#174b8d 56%,#d8a84e)" },
                    { id: "sunset", label: "Rose doré", style: "linear-gradient(135deg,#241044,#e06b8d 56%,#ffbd75)" },
                    { id: "neon", label: "Néon", style: "linear-gradient(135deg,#10051f,#6e21a8 56%,#18b9bc)" },
                    { id: "garden", label: "Jardin", style: "linear-gradient(135deg,#0d382d,#4e9b71 56%,#c2d97e)" },
                    { id: "birthday-rose", label: "Joyeux anniversaire · Rose", style: "url('/photobooth-backgrounds/anniversaire-plum.jpg') center / cover" },
                    { id: "birthday-pastel", label: "Anniversaire pastel", style: "url('/photobooth-backgrounds/anniversaire-pastel.jpg') center / cover" },
                    { id: "new-year-paris", label: "Bonne année · Paris", style: "url('/photobooth-backgrounds/nouvel-an-paris.jpg') center / cover" },
                    { id: "new-year-silver", label: "Champagne argent", style: "url('/photobooth-backgrounds/new-year-silver-champagne.jpg') center / cover" },
                    { id: "new-year-disco", label: "Disco 2027", style: "url('/photobooth-backgrounds/new-year-disco-2027.webp') center / cover" },
                    { id: "new-year-clock", label: "Compte à rebours", style: "url('/photobooth-backgrounds/new-year-countdown-clock.webp') center / cover" },
                    { id: "new-year-aqua", label: "Bonne année · Turquoise", style: "url('/photobooth-backgrounds/new-year-aqua-2027.webp') center / cover" },
                    { id: "new-year-fireworks", label: "Feux d’artifice 2027", style: "url('/photobooth-backgrounds/new-year-fireworks-2027.jpg') center / cover" },
                    { id: "new-year-ornate", label: "Cadre doré 2027", style: "url('/photobooth-backgrounds/new-year-ornate-gold-frame.webp') center / cover" },
                    { id: "new-year-colorful", label: "Feux multicolores", style: "url('/photobooth-backgrounds/new-year-colorful-fireworks.webp') center / cover" },
                  ].map((background) => (
                    <button
                      key={background.id || "none"}
                      type="button"
                      onClick={() => chooseVirtualBackground(background.id)}
                      disabled={isLoadingSegmenter}
                      className={`min-h-16 rounded-2xl border px-3 py-3 text-left text-xs font-bold transition-all active:scale-95 disabled:opacity-50 ${
                        selectedVirtualBackground === background.id
                          ? "border-[#D080A0] ring-2 ring-[#D080A0]/60"
                          : "border-white/25 hover:border-[#D080A0]"
                      }`}
                      style={{ background: background.style }}
                    >
                      {background.label}
                    </button>
                  ))}
                </div>
                <p className="mb-2 mt-4 text-xs font-black uppercase tracking-widest text-[#D080A0]">Couleur du fond physique</p>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: "auto", label: "Auto (IA)" },
                    { id: "white", label: "Blanc" },
                    { id: "green", label: "Vert" },
                    { id: "blue", label: "Bleu" },
                  ].map((color) => (
                    <button
                      key={color.id}
                      type="button"
                      onClick={() => setPhysicalBackdropColor(color.id)}
                      className={`rounded-xl border px-3 py-2 text-xs font-bold transition-all active:scale-95 ${
                        physicalBackdropColor === color.id
                          ? "border-[#D080A0] bg-[#D080A0]/20 ring-1 ring-[#D080A0]"
                          : "border-white/20 hover:border-[#D080A0]"
                      }`}
                    >
                      {color.label}
                    </button>
                  ))}
                </div>
                <p className="mt-3 text-[11px] opacity-75">Le détourage se fait directement sur cet appareil.</p>
                {virtualBackgroundError && <p role="alert" className="mt-2 text-xs text-pink-300">{virtualBackgroundError}</p>}
              </div>
            </div>
          )}

          {showFrameSelector && (
            <div className="absolute bottom-28 left-0 right-0 z-[9999] pointer-events-auto px-4">
              <div className={`mx-auto flex max-w-[720px] gap-2 overflow-x-auto rounded-full px-4 py-3 backdrop-blur-2xl border shadow-[0_20px_50px_rgba(0,0,0,0.8)] ${
                darkMode ? 'bg-[#170c2c]/95 border-white/20' : 'bg-[#eaeaea]/95 border-slate-300'
              }`}>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedFrameNumber(0);
                    setFrameUrl(null);
                    setShowFrameSelector(false);
                  }}
                  className={`relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 transition-transform cursor-pointer ${
                    selectedFrameNumber === 0
                      ? "scale-110 border-[#D080A0] bg-white/10 text-[#D080A0] shadow-[0_0_15px_rgba(208,128,160,0.6)]"
                      : darkMode ? "border-white/30 bg-white/5 text-white hover:border-white/60" : "border-slate-300 bg-white text-slate-700 hover:border-slate-500"
                  }`}
                  aria-label="Aucun cadre"
                >
                  <X size={22} />
                </button>

                {frameUrls.map((frame) => (
                  <button
                    key={frame.number}
                    type="button"
                    onClick={() => {
                      setSelectedFrameNumber(frame.number);
                      setShowFrameSelector(false);
                    }}
                    className={`relative h-12 w-12 shrink-0 overflow-hidden rounded-full border-2 transition-transform cursor-pointer ${
                      selectedFrameNumber === frame.number
                        ? "scale-110 border-[#D080A0] shadow-[0_0_15px_rgba(208,128,160,0.6)]"
                        : darkMode ? "border-white/30 hover:border-white/60" : "border-slate-300 hover:border-slate-500"
                    }`}
                  >
                    <img
                      src={frame.url}
                      alt={`Cadre ${frame.number}`}
                      className="h-full w-full object-cover"
                    />
                  </button>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {countdown !== null && (
        <div className="absolute inset-0 flex items-center justify-center z-40 text-[200px] font-black italic bg-gradient-to-r from-[#D080A0] via-[#D080A0] to-[#D080A0] bg-clip-text text-transparent animate-pulse drop-shadow-[0_0_50px_rgba(208,128,160,0.8)]">
          {countdown}
        </div>
      )}

      {challengeTimer !== null && currentChallenge && (
        <div className="absolute top-12 inset-x-4 z-40 flex flex-col items-center pointer-events-none">
          <div className={`border-2 border-[#D080A0] px-8 py-6 rounded-[35px] max-w-xl w-full text-center shadow-[0_0_50px_rgba(251,191,36,0.5)] backdrop-blur-2xl animate-in zoom-in duration-200 ${
            darkMode ? 'bg-[#170c2c]/95' : 'bg-[#eaeaea]/95'
          }`}>
            <div className="flex items-center justify-center gap-2 text-[#D080A0] text-xs font-black uppercase tracking-widest mb-2">
              <Shuffle size={16} className="animate-spin text-[#D080A0]" /> Défi Flash en cours ({challengeTimer}s)
            </div>
            <h3 className={`text-2xl md:text-3xl font-black italic uppercase tracking-tight leading-tight ${darkMode ? 'text-white' : 'text-slate-900'}`}>
              {currentChallenge}
            </h3>
          </div>
        </div>
      )}

      {flash && <div className="absolute inset-0 bg-white z-50" />}

      {step === 'live' && countdown === null && challengeTimer === null && (
        <div className="absolute bottom-10 w-full flex justify-center items-center gap-6 z-40">
          <button
            type="button"
            onClick={() => window.history.back()}
            className={`p-4 border backdrop-blur-xl rounded-full transition-all cursor-pointer shadow-lg active:scale-95 ${
              darkMode ? 'bg-white/10 hover:bg-white/20 border-white/20 text-white' : 'bg-[#eaeaea] hover:bg-[#dedede] border-slate-300 text-slate-800'
            }`}
          >
            <X size={24} />
          </button>

          <button
            type="button"
            onClick={startChallengeProcess}
            disabled={isUploading || !isOnline || isLoadingSegmenter || (Boolean(selectedVirtualBackground) && !isVirtualFrameReady)}
            className="flex flex-col items-center justify-center w-16 h-16 bg-gradient-to-tr from-[#D080A0] via-[#D080A0] to-[#D080A0] rounded-full border-2 border-[#D080A0] hover:scale-105 shadow-[0_0_25px_rgba(208,128,160,0.6)] transition-all cursor-pointer text-white"
            aria-label="Lancer un défi aléatoire"
          >
            <Shuffle size={20} className="stroke-[2.5]" />
            <span className="text-[9px] font-black uppercase tracking-tighter">Défi</span>
          </button>

          <button
            type="button"
            onClick={startPhotoProcess}
            disabled={isUploading || !isOnline || isLoadingSegmenter || (Boolean(selectedVirtualBackground) && !isVirtualFrameReady)}
            className="w-20 h-20 bg-white rounded-full border-4 border-[#D080A0] hover:scale-105 shadow-[0_0_35px_rgba(208,128,160,0.8)] transition-transform cursor-pointer"
            aria-label="Prendre une photo"
          />

          <button
            type="button"
            onClick={toggleFullScreen}
            className={`p-4 border backdrop-blur-xl rounded-full transition-all cursor-pointer shadow-lg active:scale-95 ${
              darkMode ? 'bg-white/10 hover:bg-white/20 border-white/20 text-white' : 'bg-[#eaeaea] hover:bg-[#dedede] border-slate-300 text-slate-800'
            }`}
          >
            <Maximize2 size={24} />
          </button>
        </div>
      )}
    </main>
  );
}
