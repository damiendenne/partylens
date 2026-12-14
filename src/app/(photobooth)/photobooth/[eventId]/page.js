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
const SNAP_SAMPLE_WEB_LENS_GROUP_ID = "4fac156d-dc30-42e8-bfbf-ff8b13e0ac54";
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
  { id: "heart-glasses", label: "Lunettes cœur", icon: "💗", asset: "/photobooth-face-effects/heart-glasses.webp", anchor: "eyes", scale: 2.35 },
  { id: "cat-eye-glasses", label: "Lunettes chic", icon: "🕶️", asset: "/photobooth-face-effects/cat-eye-glasses.webp", anchor: "eyes", scale: 2.35 },
  { id: "tiara", label: "Diadème", icon: "👑", asset: "/photobooth-face-effects/tiara.webp", anchor: "top", scale: 1.05, offset: -0.2 },
  { id: "bunny-ears", label: "Oreilles de lapin", icon: "🐰", asset: "/photobooth-face-effects/bunny-ears.webp", anchor: "top", scale: 1.1, offset: -0.48 },
  { id: "puppy-ears", label: "Oreilles de chiot", icon: "🐶", asset: "/photobooth-face-effects/puppy-ears.webp", anchor: "top", scale: 1.1, offset: -0.16 },
  { id: "flower-crown", label: "Couronne de fleurs", icon: "🌸", asset: "/photobooth-face-effects/flower-crown.webp", anchor: "top", scale: 1.12, offset: -0.1 },
  { id: "halo", label: "Halo scintillant", icon: "😇", asset: "/photobooth-face-effects/halo.webp", anchor: "top", scale: 0.92, offset: -0.42 },
  { id: "devil-horns", label: "Cornes lumineuses", icon: "😈", asset: "/photobooth-face-effects/devil-horns.webp", anchor: "top", scale: 1.08, offset: -0.12 },
  ...[
    ["blush-rose", "Blush rosé", "makeup", "blush", "#ff6297", "💄"],
    ["blush-peche", "Blush pêche", "makeup", "blush", "#ff986e", "🍑"],
    ["glow-rose", "Éclat rosé", "makeup", "glow", "#f15a9d", "✨"],
    ["glam-dore", "Glam doré", "makeup", "glam", "#e4ad43", "🌟"],
    ["smoky-violet", "Smoky violet", "makeup", "eyes", "#8a55cf", "🪻"],
    ["ombres-rose", "Ombres rose", "makeup", "eyes", "#ed70aa", "🌺"],
    ["liner-bleu", "Liner bleu", "makeup", "liner", "#33c7ee", "🦋"],
    ["levres-rouges", "Lèvres rouges", "makeup", "lips", "#df2749", "💋"],
    ["visage-rose", "Masque rosé", "tint", "soft", "#f44b9a", "🩷"],
    ["visage-glace", "Masque glacier", "tint", "ice", "#3dd9f2", "🧊"],
    ["visage-menthe", "Masque menthe", "tint", "soft", "#39d8a2", "🍃"],
    ["visage-violet", "Masque violet", "tint", "soft", "#9b63f5", "💜"],
    ["visage-or", "Masque doré", "tint", "metal", "#e4b33f", "✨"],
    ["visage-cyber", "Masque cyber", "tint", "cyber", "#24e4e6", "🤖"],
    ["visage-holo", "Masque holographique", "tint", "holo", "#bd6cff", "🌈"],
    ["visage-lune", "Masque lunaire", "tint", "moon", "#b6c8ff", "🌙"],
    ["taches-rousse", "Taches de rousseur", "decoration", "freckles", "#b96d45", "☀️"],
    ["taches-paillettes", "Taches scintillantes", "decoration", "glitter", "#ffcf53", "✨"],
    ["constellation", "Constellation", "decoration", "stars", "#b68cff", "🌌"],
    ["coeurs-joues", "Cœurs sur les joues", "decoration", "hearts", "#ff5a9d", "💞"],
    ["papillons", "Papillons", "decoration", "butterfly", "#fd88c2", "🦋"],
    ["strass", "Strass lumineux", "decoration", "gems", "#7ceaff", "💎"],
    ["joues-arc-en-ciel", "Joues arc-en-ciel", "decoration", "rainbow", "#ff76bb", "🌈"],
    ["etoiles-regard", "Étoiles du regard", "decoration", "eyeStars", "#ffd36a", "⭐"],
    ["chat-rose", "Chat glamour", "paint", "cat", "#f186b7", "🐱"],
    ["tigre", "Tigre", "paint", "tiger", "#f18a32", "🐯"],
    ["renard", "Renard", "paint", "fox", "#e98342", "🦊"],
    ["biche", "Biche féerique", "paint", "deer", "#dfa966", "🦌"],
    ["panda", "Panda", "paint", "panda", "#34313d", "🐼"],
    ["leopard", "Léopard", "paint", "leopard", "#e1a344", "🐆"],
    ["arlequin", "Arlequin", "paint", "clown", "#e94d75", "🎭"],
    ["crane-neon", "Crâne néon", "paint", "skull", "#83f0d7", "💀"],
  ].map(([id, label, mode, style, color, icon]) => ({ id, label, mode, style, color, icon })),
];

const FACE_OVAL = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109];
const LEFT_EYE = [33, 246, 161, 160, 159, 158, 157, 173, 133, 155, 154, 153, 145, 144, 163, 7];
const RIGHT_EYE = [362, 398, 384, 385, 386, 387, 388, 466, 263, 249, 390, 373, 374, 380, 381, 382];
const LIPS = [61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291, 375, 321, 405, 314, 17, 84, 181, 91, 146];
const FACE_ASSET_BOUNDS = {
  "heart-glasses": [0.025, 0.36, 0.973, 0.764],
  "cat-eye-glasses": [0.034, 0.397, 0.97, 0.724],
  tiara: [0.059, 0.244, 0.934, 0.754],
  "bunny-ears": [0.08, 0.079, 0.925, 0.943],
  "puppy-ears": [0.027, 0.219, 0.968, 0.806],
  "flower-crown": [0.034, 0.233, 0.966, 0.732],
  halo: [0.045, 0.266, 0.948, 0.713],
  "devil-horns": [0.013, 0.14, 0.98, 0.825],
};

function traceLandmarkPath(context, points, indices, close = true) {
  const first = points[indices[0]];
  if (!first) return;
  context.beginPath();
  context.moveTo(first.x, first.y);
  for (let i = 1; i < indices.length; i += 1) {
    const point = points[indices[i]];
    if (point) context.lineTo(point.x, point.y);
  }
  if (close) context.closePath();
}

function drawFaceEffect(context, faces, width, height, effect, imageCache) {
  if (!effect || !faces?.length) return;
  const definition = FACE_EFFECTS.find((item) => item.id === effect);
  if (!definition) return;
  let image = null;
  if (definition.asset) {
    image = imageCache.get(effect);
    if (!image) {
      image = new Image();
      image.src = definition.asset;
      imageCache.set(effect, image);
    }
    if (!image.complete || !image.naturalWidth) return;
  }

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
    const localPoints = points.map((point) => {
      const dx = point.x - centerX;
      const dy = point.y - centerY;
      return { x: dx * cosine + dy * sine, y: -dx * sine + dy * cosine };
    });
    const point = (index) => localPoints[index];
    const eyeCenter = (indexes) => {
      const selected = indexes.map(point).filter(Boolean);
      return selected.reduce((sum, item) => ({ x: sum.x + item.x / selected.length, y: sum.y + item.y / selected.length }), { x: 0, y: 0 });
    };
    const leftEye = eyeCenter([33, 133, 159, 145]);
    const rightEye = eyeCenter([362, 263, 386, 374]);
    const eyeDistance = Math.hypot(rightEye.x - leftEye.x, rightEye.y - leftEye.y);

    context.save();
    context.translate(centerX, centerY);
    context.rotate(angle);

    if (definition.asset) {
      const bounds = FACE_ASSET_BOUNDS[effect] || [0, 0, 1, 1];
      const visibleRatio = bounds[2] - bounds[0];
      const visibleWidth = definition.anchor === "eyes" ? eyeDistance * definition.scale : faceWidth * definition.scale;
      const sourceWidth = visibleWidth / visibleRatio;
      const sourceHeight = sourceWidth * image.naturalHeight / image.naturalWidth;
      const visibleCenterX = (bounds[0] + bounds[2]) / 2;
      const visibleCenterY = (bounds[1] + bounds[3]) / 2;
      const anchorY = definition.anchor === "eyes" ? (leftEye.y + rightEye.y) / 2 : point(10).y + definition.offset * faceWidth;
      context.drawImage(image, -sourceWidth * visibleCenterX, anchorY - sourceHeight * visibleCenterY, sourceWidth, sourceHeight);
      context.restore();
      return;
    }

    if (definition.mode === "tint") {
      traceLandmarkPath(context, localPoints, FACE_OVAL);
      context.save();
      context.clip();
      const top = point(10).y - faceWidth * 0.08;
      const bottom = point(152).y + faceWidth * 0.06;
      const gradient = context.createLinearGradient(0, top, 0, bottom);
      gradient.addColorStop(0, `${definition.color}55`);
      gradient.addColorStop(0.52, `${definition.color}38`);
      gradient.addColorStop(1, `${definition.color}62`);
      context.fillStyle = gradient;
      context.fillRect(-faceWidth, top, faceWidth * 2, bottom - top);
      context.globalCompositeOperation = "destination-out";
      [LEFT_EYE, RIGHT_EYE, LIPS].forEach((feature) => {
        traceLandmarkPath(context, localPoints, feature);
        context.fill();
      });
      context.globalCompositeOperation = "source-over";
      context.restore();
      if (definition.style === "cyber" || definition.style === "holo" || definition.style === "ice") {
        context.globalAlpha = 0.55;
        context.strokeStyle = definition.color;
        context.lineWidth = Math.max(1.5, faceWidth * 0.012);
        [[205, 50, 187], [425, 280, 411], [10, 9, 8]].forEach((line) => {
          context.beginPath();
          context.moveTo(point(line[0]).x, point(line[0]).y);
          context.quadraticCurveTo(point(line[1]).x, point(line[1]).y, point(line[2]).x, point(line[2]).y);
          context.stroke();
        });
      }
      context.restore();
      return;
    }

    if (definition.mode === "makeup") {
      if (definition.style === "blush" || definition.style === "glow" || definition.style === "glam") {
        [205, 425].forEach((index) => {
          const cheek = point(index);
          const radius = faceWidth * (definition.style === "glow" ? 0.19 : 0.14);
          const gradient = context.createRadialGradient(cheek.x, cheek.y, 0, cheek.x, cheek.y, radius);
          gradient.addColorStop(0, `${definition.color}9c`);
          gradient.addColorStop(0.55, `${definition.color}55`);
          gradient.addColorStop(1, `${definition.color}00`);
          context.fillStyle = gradient;
          context.beginPath();
          context.ellipse(cheek.x, cheek.y, radius, radius * 0.57, 0, 0, Math.PI * 2);
          context.fill();
        });
      }
      if (["eyes", "liner", "glam"].includes(definition.style)) {
        [LEFT_EYE, RIGHT_EYE].forEach((eye, index) => {
          const eyeCenterPoint = index === 0 ? leftEye : rightEye;
          traceLandmarkPath(context, localPoints, eye);
          context.save();
          context.clip();
          const eyeGradient = context.createRadialGradient(eyeCenterPoint.x, eyeCenterPoint.y, faceWidth * 0.015, eyeCenterPoint.x, eyeCenterPoint.y - faceWidth * 0.09, faceWidth * 0.18);
          eyeGradient.addColorStop(0, `${definition.color}aa`);
          eyeGradient.addColorStop(1, `${definition.color}00`);
          context.fillStyle = eyeGradient;
          context.fillRect(eyeCenterPoint.x - faceWidth * 0.25, eyeCenterPoint.y - faceWidth * 0.2, faceWidth * 0.5, faceWidth * 0.24);
          context.restore();
          if (definition.style === "liner" || definition.style === "glam") {
            context.strokeStyle = `${definition.color}e8`;
            context.lineWidth = faceWidth * 0.018;
            context.lineCap = "round";
            context.beginPath();
            context.moveTo(point(33).x, point(33).y);
            context.quadraticCurveTo(eyeCenterPoint.x, eyeCenterPoint.y - faceWidth * 0.075, point(133).x, point(133).y);
            context.stroke();
          }
        });
      }
      if (definition.style === "lips" || definition.style === "glam") {
        traceLandmarkPath(context, localPoints, LIPS);
        context.fillStyle = `${definition.color}b0`;
        context.fill();
      }
      context.restore();
      return;
    }

    if (definition.mode === "decoration") {
      if (definition.style === "freckles" || definition.style === "glitter") {
        const cheekCenters = [point(205), point(425)];
        cheekCenters.forEach((cheek, side) => {
          for (let i = 0; i < 10; i += 1) {
            const column = i % 5;
            const row = Math.floor(i / 5);
            const x = cheek.x + (column - 2) * faceWidth * 0.037 + (row ? faceWidth * 0.014 : 0);
            const y = cheek.y + (row - 0.5) * faceWidth * 0.05 + (side ? 0 : faceWidth * 0.006);
            context.beginPath();
            context.arc(x, y, faceWidth * (definition.style === "glitter" ? 0.012 : 0.009), 0, Math.PI * 2);
            context.fillStyle = definition.style === "glitter" ? "#fff0a8" : definition.color;
            context.shadowColor = definition.style === "glitter" ? definition.color : "transparent";
            context.shadowBlur = definition.style === "glitter" ? faceWidth * 0.025 : 0;
            context.fill();
          }
        });
      } else {
        const cheekCenters = [point(205), point(425)];
        cheekCenters.forEach((cheek, side) => {
          context.save();
          context.translate(cheek.x, cheek.y - faceWidth * 0.04);
          if (definition.style === "hearts") {
            context.scale(faceWidth * 0.065, faceWidth * 0.065);
            context.beginPath();
            context.moveTo(0, 0.6);
            context.bezierCurveTo(-1.1, -0.05, -0.8, -0.95, 0, -0.38);
            context.bezierCurveTo(0.8, -0.95, 1.1, -0.05, 0, 0.6);
            context.fillStyle = definition.color;
            context.fill();
          } else if (definition.style === "butterfly") {
            context.scale(faceWidth * 0.045, faceWidth * 0.045);
            context.fillStyle = definition.color;
            context.beginPath();
            context.ellipse(-0.45, -0.15, 0.42, 0.58, -0.5, 0, Math.PI * 2);
            context.ellipse(0.45, -0.15, 0.42, 0.58, 0.5, 0, Math.PI * 2);
            context.ellipse(-0.3, 0.48, 0.28, 0.38, 0.5, 0, Math.PI * 2);
            context.ellipse(0.3, 0.48, 0.28, 0.38, -0.5, 0, Math.PI * 2);
            context.fill();
          } else if (definition.style === "rainbow") {
            ["#ff6b7b", "#ffbd59", "#80dc8d", "#53b8ff", "#bc7bff"].forEach((color, index) => {
              context.beginPath();
              context.arc(0, 0, faceWidth * (0.12 - index * 0.012), Math.PI * 1.1, Math.PI * 1.9);
              context.strokeStyle = color;
              context.lineWidth = faceWidth * 0.016;
              context.stroke();
            });
          } else {
            context.fillStyle = definition.color;
            context.shadowColor = definition.color;
            context.shadowBlur = faceWidth * 0.04;
            context.beginPath();
            context.arc(0, 0, faceWidth * 0.027, 0, Math.PI * 2);
            context.fill();
            if (definition.style === "stars" || definition.style === "eyeStars" || definition.style === "gems") {
              context.beginPath();
              context.arc(side ? point(263).x - cheek.x : point(33).x - cheek.x, faceWidth * (definition.style === "eyeStars" ? -0.32 : -0.2), faceWidth * 0.018, 0, Math.PI * 2);
              context.fill();
            }
          }
          context.restore();
        });
      }
      context.restore();
      return;
    }

    if (definition.mode === "paint") {
      const eyePatch = (indexes, color = definition.color, alpha = "9e") => {
        traceLandmarkPath(context, localPoints, indexes);
        context.fillStyle = `${color}${alpha}`;
        context.fill();
      };
      if (["cat", "fox", "deer", "tiger", "leopard"].includes(definition.style)) {
        [LEFT_EYE, RIGHT_EYE].forEach((eye) => eyePatch(eye, definition.color, "88"));
      }
      if (definition.style === "panda" || definition.style === "leopard") {
        [LEFT_EYE, RIGHT_EYE].forEach((eye) => eyePatch(eye, definition.style === "panda" ? "#26222c" : definition.color, "b0"));
      }
      if (["cat", "tiger", "fox", "deer", "clown", "skull"].includes(definition.style)) {
        const nose = point(1);
        context.fillStyle = definition.style === "skull" ? "#e9fff7b0" : `${definition.color}b0`;
        context.beginPath();
        context.moveTo(nose.x - faceWidth * 0.045, nose.y - faceWidth * 0.01);
        context.lineTo(nose.x + faceWidth * 0.045, nose.y - faceWidth * 0.01);
        context.lineTo(nose.x, nose.y + faceWidth * 0.04);
        context.closePath();
        context.fill();
      }
      if (definition.style === "cat" || definition.style === "tiger" || definition.style === "fox") {
        context.strokeStyle = definition.style === "tiger" ? "#2c1a11dd" : `${definition.color}e0`;
        context.lineWidth = faceWidth * 0.016;
        context.lineCap = "round";
        [-1, 1].forEach((side) => {
          const cheek = side < 0 ? point(205) : point(425);
          for (let i = 0; i < (definition.style === "tiger" ? 3 : 2); i += 1) {
            context.beginPath();
            context.moveTo(cheek.x + side * faceWidth * 0.03, cheek.y + faceWidth * (i - 1) * 0.045);
            context.quadraticCurveTo(cheek.x + side * faceWidth * 0.15, cheek.y + faceWidth * (i - 1) * 0.05, cheek.x + side * faceWidth * 0.24, cheek.y + faceWidth * (i - 1) * 0.07);
            context.stroke();
          }
        });
      }
      if (["tiger", "deer", "clown", "skull"].includes(definition.style)) {
        context.strokeStyle = `${definition.color}e8`;
        context.lineWidth = faceWidth * (definition.style === "tiger" ? 0.04 : 0.025);
        context.lineCap = "round";
        [-1, 1].forEach((side) => {
          const start = point(10);
          const brow = side < 0 ? point(70) : point(300);
          context.beginPath();
          context.moveTo(start.x, start.y + faceWidth * 0.03);
          context.quadraticCurveTo(brow.x, brow.y - faceWidth * 0.02, brow.x + side * faceWidth * 0.1, brow.y + faceWidth * 0.08);
          context.stroke();
        });
      }
      if (definition.style === "deer") {
        for (let i = 0; i < 6; i += 1) {
          const x = (i - 2.5) * faceWidth * 0.055;
          const y = point(10).y + faceWidth * (0.13 + (i % 2) * 0.05);
          context.beginPath();
          context.arc(x, y, faceWidth * 0.014, 0, Math.PI * 2);
          context.fillStyle = "#fff4d5";
          context.fill();
        }
      }
      if (definition.style === "skull") {
        traceLandmarkPath(context, localPoints, LIPS);
        context.fillStyle = "#f4fff1b8";
        context.fill();
        [leftEye, rightEye].forEach((eye) => {
          context.beginPath();
          context.arc(eye.x, eye.y, faceWidth * 0.09, 0, Math.PI * 2);
          context.fillStyle = "#132c35d0";
          context.fill();
        });
      }
      context.restore();
    }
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
  const snapCanvasRef = useRef(null);
  const snapCaptureCanvasRef = useRef(null);
  const snapSessionRef = useRef(null);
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
  const [cameraStream, setCameraStream] = useState(null);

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
  const [snapLenses, setSnapLenses] = useState([]);
  const [selectedSnapLensId, setSelectedSnapLensId] = useState(null);
  const [snapLensStatus, setSnapLensStatus] = useState("idle");
  const [snapLensActive, setSnapLensActive] = useState(false);
  const [snapLensError, setSnapLensError] = useState("");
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
        setCameraStream(stream);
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

  const shouldInitializeSnap = (showPhotoFilterSelector && filterPanelTab === "snap") || Boolean(selectedSnapLensId);

  useEffect(() => {
    if (!shouldInitializeSnap || !cameraStream) return;

    const apiToken = process.env.NEXT_PUBLIC_SNAP_CAMERA_KIT_API_TOKEN;
    const lensGroupId = process.env.NEXT_PUBLIC_SNAP_CAMERA_KIT_LENS_GROUP_ID || SNAP_SAMPLE_WEB_LENS_GROUP_ID;
    let active = true;
    let cameraKit;
    let session;
    setSnapLensError("");

    if (!apiToken) {
      setSnapLensStatus("error");
      setSnapLensError("Camera Kit n’est pas configuré. Ajoute NEXT_PUBLIC_SNAP_CAMERA_KIT_API_TOKEN dans l’environnement, puis redéploie.");
      return;
    }

    setSnapLensStatus("loading");
    setSnapLenses([]);

    (async () => {
      try {
        const { bootstrapCameraKit, createMediaStreamSource, Transform2D } = await import("@snap/camera-kit");
        cameraKit = await bootstrapCameraKit({ apiToken });
        if (!active || !snapCanvasRef.current) {
          await cameraKit.destroy();
          return;
        }

        session = await cameraKit.createSession({ liveRenderTarget: snapCanvasRef.current });
        const source = createMediaStreamSource(cameraStream, {
          transform: Transform2D.MirrorX,
          cameraType: "user",
        });
        await session.setSource(source);
        if (!active) {
          await cameraKit.destroy();
          return;
        }

        snapSessionRef.current = session;
        snapCaptureCanvasRef.current = session.output.capture;
        session.events.addEventListener("error", (event) => {
          console.error("Erreur Camera Kit :", event.detail?.error);
          if (active) setSnapLensError("Une lens Snap a rencontré une erreur. Essaie une autre lens ou reviens à la caméra normale.");
        });

        const { lenses, errors } = await cameraKit.lensRepository.loadLensGroups([lensGroupId]);
        if (!active) return;
        setSnapLenses(lenses || []);
        if (!lenses?.length) {
          throw errors?.[0] || new Error("Aucune lens disponible dans ce groupe.");
        }
        setSnapLensStatus("ready");
        await session.play("live");
        await session.play("capture");
      } catch (error) {
        console.error("Impossible de démarrer Camera Kit :", error);
        if (active) {
          setSnapLensStatus("error");
          setSnapLensError("Camera Kit n’a pas pu démarrer. Vérifie le token Staging, le Lens Group ID et l’accès réseau, puis réessaie.");
        }
      }
    })();

    return () => {
      active = false;
      const currentKit = cameraKit;
      const currentSession = session;
      snapSessionRef.current = null;
      snapCaptureCanvasRef.current = null;
      if (currentSession) void currentSession.pause();
      if (currentKit) void currentKit.destroy().catch(() => {});
    };
  }, [cameraStream, shouldInitializeSnap]);

  useEffect(() => {
    const session = snapSessionRef.current;
    if (!session || snapLensStatus !== "ready") return;

    let active = true;
    if (!selectedSnapLensId) {
      setSnapLensActive(false);
      void session.removeLens().catch(() => {});
      return () => { active = false; };
    }

    const lens = snapLenses.find((item) => item.id === selectedSnapLensId);
    if (!lens) return;
    setSnapLensError("");
    setSnapLensActive(false);
    session.applyLens(lens).then(async (applied) => {
      if (!active || !applied) return;
      await session.play("live");
      await session.play("capture");
      if (active) setSnapLensActive(true);
    }).catch((error) => {
      console.error("Impossible d’appliquer la lens Snap :", error);
      if (active) setSnapLensError("Cette lens n’a pas pu être appliquée. Essaie une autre lens.");
    });

    return () => { active = false; };
  }, [selectedSnapLensId, snapLensStatus, snapLenses]);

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
        const faceCenter = (face) => face?.[1] || face?.[0] || [0.5, 0.5];
        const unusedPrevious = new Set(previousFaces.map((_, index) => index));
        faceLandmarksRef.current = detectedFaces.map((face) => {
          const center = faceCenter(face);
          let closestIndex = -1;
          let closestDistance = 0.12;
          for (const index of unusedPrevious) {
            const previousCenter = faceCenter(previousFaces[index]);
            const distance = Math.hypot(center[0] - previousCenter[0], center[1] - previousCenter[1]);
            if (distance < closestDistance) {
              closestDistance = distance;
              closestIndex = index;
            }
          }
          const previousFace = closestIndex >= 0 ? previousFaces[closestIndex] : null;
          if (closestIndex >= 0) unusedPrevious.delete(closestIndex);
          if (!previousFace || previousFace.length !== face.length) return face;
          return face.map(([x, y, z], pointIndex) => {
            const previousPoint = previousFace[pointIndex];
            if (!previousPoint) return [x, y, z];
            const smoothing = 0.64;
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
      const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
      const backingWidth = Math.round(viewWidth * pixelRatio);
      const backingHeight = Math.round(viewHeight * pixelRatio);
      if (overlay.width !== backingWidth || overlay.height !== backingHeight) {
        overlay.width = backingWidth;
        overlay.height = backingHeight;
      }
      context?.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      context?.clearRect(0, 0, viewWidth, viewHeight);
      if (context) drawFaceEffect(context, faceLandmarksRef.current, viewWidth, viewHeight, faceEffectRef.current, faceEffectImagesRef.current);

      if (workerReady && video.readyState >= 2 && video.videoWidth && !inferencePending && now - lastInferenceAt >= 80) {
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
        const scale = Math.min(1, 960 / Math.max(viewWidth, viewHeight));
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
    if (selectedSnapLensId && !snapLensActive) {
      alert("La lens Snap est en cours de chargement. Réessaie dans un instant.");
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
    if (selectedSnapLensId && !snapLensActive) {
      alert("La lens Snap est en cours de chargement. Réessaie dans un instant.");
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
    if (background && selectedSnapLensId) {
      setSnapLensError("Désactive la lens Snap avant de choisir un fond virtuel.");
      setShowBackgroundSelector(false);
      setFilterPanelTab("snap");
      setShowPhotoFilterSelector(true);
      return;
    }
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
    if (selectedSnapLensId && !snapLensActive) {
      alert("La lens Snap est en cours de chargement. Attends un instant puis réessaie.");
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
    const snapCaptureCanvas = snapLensActive ? snapCaptureCanvasRef.current : null;
    const hasSnapLens = Boolean(snapCaptureCanvas?.width && snapCaptureCanvas?.height);
    const faceOverlay = faceOverlayCanvasRef.current;
    const hasVirtualBackground = !hasSnapLens && Boolean(selectedVirtualBackground && virtualCanvas?.width && virtualCanvas?.height);
    const useFaceViewport = Boolean(selectedFaceEffect && !hasVirtualBackground && faceOverlay?.width && faceOverlay?.height);
    canvas.width = hasSnapLens ? snapCaptureCanvas.width : hasVirtualBackground ? virtualCanvas.width : useFaceViewport ? faceOverlay.width : video.videoWidth;
    canvas.height = hasSnapLens ? snapCaptureCanvas.height : hasVirtualBackground ? virtualCanvas.height : useFaceViewport ? faceOverlay.height : video.videoHeight;

    const ctx = canvas.getContext("2d");

    if (!ctx) return;

    const photoSource = hasSnapLens ? snapCaptureCanvas : hasVirtualBackground ? virtualCanvas : video;

    // Le retour caméra avant est inversé pour suivre le mouvement de la personne.
    // Le canevas du fond virtuel est déjà miroir ; la vidéo brute doit l’être ici.
    const activePhotoFilter = PHOTO_FILTERS.find((filter) => filter.id === selectedPhotoFilter);
    ctx.filter = hasSnapLens
      ? activePhotoFilter?.css || "none"
      : selectedPhotoFilter === "natural"
        ? hasVirtualBackground
          ? "brightness(1.12) contrast(1.04) saturate(1.06)"
          : "brightness(4) contrast(1) saturate(1.1)"
        : activePhotoFilter?.css || "none";
    if (hasSnapLens) {
      ctx.drawImage(photoSource, 0, 0, canvas.width, canvas.height);
    } else if (useFaceViewport) {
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
        className={`absolute inset-0 w-full h-full object-cover -scale-x-100 z-0 ${snapLensActive || (selectedVirtualBackground && isVirtualFrameReady) || (step !== 'live' && countdown === null && challengeTimer === null) ? 'hidden' : ''}`}
      />
      <canvas
        ref={virtualCanvasRef}
        aria-label="Aperçu de la caméra avec fond virtuel"
        style={{ filter: PHOTO_FILTERS.find((filter) => filter.id === selectedPhotoFilter)?.css || "none" }}
        className={`absolute inset-0 w-full h-full object-fill z-0 ${!selectedVirtualBackground || !isVirtualFrameReady || (step !== 'live' && countdown === null && challengeTimer === null) ? 'hidden' : ''}`}
      />
      <canvas
        ref={snapCanvasRef}
        aria-label="Aperçu caméra avec lens Snap"
        style={{ filter: PHOTO_FILTERS.find((filter) => filter.id === selectedPhotoFilter)?.css || "none" }}
        className={`absolute inset-0 h-full w-full object-cover z-0 ${!snapLensActive || (step !== 'live' && countdown === null && challengeTimer === null) ? 'hidden' : ''}`}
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
                  {[{ id: "photo", label: "Filtres photo" }, { id: "face", label: "Effets visage" }, { id: "snap", label: "Lenses Snap" }].map((tab) => (
                    <button key={tab.id} type="button" role="tab" aria-selected={filterPanelTab === tab.id}
                      onClick={() => setFilterPanelTab(tab.id)}
                      className={`flex-1 rounded-lg px-3 py-2 text-xs font-black transition-colors ${filterPanelTab === tab.id ? "bg-[#D080A0] text-[#170c2c]" : "opacity-80 hover:opacity-100"}`}>
                      {tab.label}
                    </button>
                  ))}
                </div>
                {filterPanelTab === "snap" ? (
                  <>
                    <p className="mb-2 text-xs font-black uppercase tracking-widest text-[#D080A0]">Lenses AR Camera Kit</p>
                    <p className="mb-3 text-[11px] opacity-75">Ces lenses de démonstration Snap servent à vérifier le moteur AR. Le groupe de test peut être remplacé par ton propre groupe Lens.</p>
                    {snapLensStatus === "loading" && <p className="mb-3 text-xs opacity-80">Connexion à Camera Kit et chargement des lenses…</p>}
                    {snapLensError && <p role="alert" className="mb-3 text-xs text-pink-300">{snapLensError}</p>}
                    {snapLensStatus === "ready" && (
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                        <button type="button" onClick={() => { setSelectedSnapLensId(null); setSnapLensError(""); }}
                          aria-pressed={!selectedSnapLensId}
                          className={`min-h-[64px] rounded-xl border px-3 py-2 text-xs font-bold ${!selectedSnapLensId ? "border-[#D080A0] bg-[#D080A0]/20 ring-1 ring-[#D080A0]" : "border-white/20 hover:border-[#D080A0]"}`}>
                          Caméra sans lens
                        </button>
                        {snapLenses.map((lens) => {
                          const lensId = lens.id || lens.identifier;
                          return (
                            <button key={lensId} type="button"
                            onClick={() => {
                                if (selectedVirtualBackground) {
                                  setSnapLensError("Désactive le fond virtuel avant de choisir une lens Snap.");
                                  return;
                                }
                                setSelectedFaceEffect(null);
                                setSelectedSnapLensId(lensId);
                                setSnapLensError("");
                              }}
                              aria-pressed={selectedSnapLensId === lensId}
                              className={`min-h-[64px] rounded-xl border px-3 py-2 text-xs font-bold ${selectedSnapLensId === lensId ? "border-[#D080A0] bg-[#D080A0]/20 ring-1 ring-[#D080A0]" : "border-white/20 hover:border-[#D080A0]"}`}>
                              {lens.name || lensId}
                            </button>
                          );
                        })}
                      </div>
                    )}
                    <p className="mt-3 text-[11px] opacity-75">Le mode staging Snap affiche son filigrane. Les fonds virtuels ne se combinent pas encore avec les lenses Camera Kit.</p>
                  </>
                ) : filterPanelTab === "photo" ? (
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
                          onClick={() => { setSelectedSnapLensId(null); setSelectedFaceEffect(effect.id); setFaceFilterError(""); }}
                          aria-pressed={selectedFaceEffect === effect.id}
                          className={`flex min-h-[86px] flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2 text-center text-[11px] font-bold transition-all active:scale-95 ${selectedFaceEffect === effect.id ? "border-[#D080A0] bg-[#D080A0]/20 ring-1 ring-[#D080A0]" : "border-white/20 hover:border-[#D080A0]"}`}>
                          {effect.asset ? <img src={effect.asset} alt="" className="h-12 w-full object-contain" /> : <span className="flex h-12 items-center text-2xl">{effect.icon || "✨"}</span>}
                          {effect.label}
                        </button>
                      ))}
                    </div>
                    {selectedFaceEffect && !isFaceFilterReady && !faceFilterError && <p className="mt-3 text-[11px] opacity-75">Chargement du suivi visage…</p>}
                    {selectedFaceEffect && isFaceFilterReady && !trackedFaceCount && <p className="mt-3 text-[11px] opacity-75">Place ton visage devant la caméra pour voir l’effet.</p>}
                    {faceFilterError && <p role="alert" className="mt-3 text-xs text-pink-300">{faceFilterError}</p>}
                    <p className="mt-3 text-[11px] opacity-75">40 effets visage suivent les yeux, les joues et le contour du visage. La précision dépend de la lumière et de la caméra.</p>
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
