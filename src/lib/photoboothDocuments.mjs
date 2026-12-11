import { jsPDF } from "jspdf";
import { buildContractPdf } from "@/app/location-photobooth/contractPdf.mjs";

const clean = value => String(value ?? "").replace(/[\u00a0\u202f]/g, " ").replace(/[\x00-\x1f]/g, " ");
const euro = value => `${Number(value || 0).toFixed(2).replace(".", ",")} €`;

export function buildSignedRentalContractPdf(reservation, logo, owner) {
  const order = {
    form: {
      name: reservation.name,
      email: reservation.email,
      phone: reservation.phone,
      address: reservation.address,
      deliveryTime: reservation.deliveryTime,
      pickupTime: reservation.pickupTime,
      depositPaymentMethod: reservation.depositPaymentMethod,
    },
    date: reservation.date,
    rentalTotal: reservation.rentalTotal,
    total: reservation.total,
  };
  return buildContractPdf(order, {
    typedName: reservation.contractName || reservation.name,
    approvalText: reservation.contractApproval || "Lu et approuvé",
    signature: reservation.contractSignature || "",
    verifiedAt: reservation.contractSignedAt,
  }, { logo, owner });
}

export function buildRentalInvoicePdf(reservation, invoiceNumber, paidAt = new Date(), logo = null) {
  const pdf = new jsPDF({ compress: true, putOnlyUsedFonts: true });
  const ink = "#271b2b", accent = "#922956", pale = "#f9edf3", grey = "#625765";
  pdf.setProperties({ title: `Facture PartyLens ${invoiceNumber}`, subject: "Location photobooth" });
  const wrap = (text, width) => pdf.splitTextToSize(clean(text), width);
  const addHeader = () => {
    if (logo) pdf.addImage(logo, "PNG", 16, 10, 30, 20, "logo");
    pdf.setFont("helvetica", "bold"); pdf.setFontSize(18); pdf.setTextColor(accent);
    pdf.text("PARTYLENS FRANCE", 52, 18);
    pdf.setFont("helvetica", "normal"); pdf.setFontSize(9); pdf.setTextColor(grey);
    pdf.text("Animation photo interactive et location photobooth", 52, 25);
    pdf.setDrawColor("#dbcad3"); pdf.line(16, 35, 194, 35);
  };
  const addFooter = () => {
    pdf.setDrawColor("#dbcad3"); pdf.line(16, 282, 194, 282);
    pdf.setFont("helvetica", "normal"); pdf.setFontSize(8); pdf.setTextColor(grey);
    pdf.text("PartyLens France - Damien Denne - SIRET 10456039600012", 16, 288);
    pdf.text(`${pdf.getCurrentPageInfo().pageNumber}`, 194, 288, { align: "right" });
  };
  addHeader();
  pdf.setFont("helvetica", "bold"); pdf.setFontSize(24); pdf.setTextColor(ink); pdf.text("FACTURE", 16, 55);
  pdf.setFont("helvetica", "normal"); pdf.setFontSize(10); pdf.setTextColor(grey);
  pdf.text(`N° ${invoiceNumber}`, 16, 64);
  pdf.text(`Date d'émission : ${new Date(paidAt).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" })}`, 16, 71);
  pdf.text("TVA non applicable, article 293 B du CGI", 16, 78);
  pdf.setFont("helvetica", "bold"); pdf.setTextColor(ink); pdf.text("PARTYLENS FRANCE", 125, 55);
  pdf.setFont("helvetica", "normal"); pdf.setTextColor(grey);
  pdf.text("Damien Denne - Micro-entreprise", 125, 63); pdf.text("30 Trouhel, 44460 Fégréac", 125, 70);
  pdf.text("contact@partylens.fr - 07 87 01 60 77", 125, 77);
  pdf.setFillColor(pale); pdf.roundedRect(16, 90, 178, 34, 3, 3, "F");
  pdf.setFont("helvetica", "bold"); pdf.setFontSize(10); pdf.setTextColor(accent); pdf.text("CLIENT", 23, 100);
  pdf.setFont("helvetica", "normal"); pdf.setTextColor(ink);
  pdf.text(wrap(reservation.name, 76), 23, 108); pdf.text(wrap(reservation.email, 76), 23, 115);
  pdf.text(wrap(reservation.phone, 76), 112, 108); pdf.text(wrap(reservation.address, 76), 112, 115);
  let y = 142;
  pdf.setFillColor(ink); pdf.roundedRect(16, y, 178, 11, 2, 2, "F");
  pdf.setFont("helvetica", "bold"); pdf.setFontSize(9); pdf.setTextColor("#ffffff");
  pdf.text("DÉSIGNATION", 23, y + 7); pdf.text("MONTANT", 158, y + 7); y += 20;
  const rows = [
    ["Location photobooth numérique - 24 heures", 159],
    [`Livraison, installation et récupération (${reservation.routeMinutes || 0} min de trajet)`, reservation.deliveryFee],
  ];
  if (reservation.projector) rows.push(["Option vidéoprojecteur", 50]);
  if (Number(reservation.printsQuantity)) rows.push([`Impressions différées - ${reservation.printsQuantity} photos`, Number(reservation.printsQuantity) * 0.2]);
  pdf.setFont("helvetica", "normal"); pdf.setTextColor(ink); pdf.setFontSize(10);
  for (const [label, amount] of rows) {
    const lines = wrap(label, 125); pdf.text(lines, 23, y); pdf.text(euro(amount), 190, y, { align: "right" });
    y += Math.max(8, lines.length * 5) + 5; pdf.setDrawColor("#eadfe6"); pdf.line(16, y - 3, 194, y - 3);
  }
  y += 5; pdf.setFont("helvetica", "bold"); pdf.setFontSize(13); pdf.text("Total location et options", 23, y); pdf.text(euro(reservation.rentalTotal), 190, y, { align: "right" });
  y += 12; pdf.setFontSize(11); pdf.setTextColor(accent); pdf.text("Caution remboursable", 23, y); pdf.text(euro(reservation.depositAmount), 190, y, { align: "right" });
  y += 9; pdf.setFont("helvetica", "normal"); pdf.setFontSize(9); pdf.setTextColor(grey);
  pdf.text(reservation.depositPaymentMethod === "card" ? "Caution encaissée par carte et remboursable selon le contrat." : "Caution par chèque à remettre lors de la livraison.", 23, y);
  y += 15; pdf.setFillColor(pale); pdf.roundedRect(16, y - 7, 178, 18, 3, 3, "F");
  pdf.setFont("helvetica", "bold"); pdf.setFontSize(14); pdf.setTextColor(ink);
  pdf.text("TOTAL RÉGLÉ EN LIGNE", 23, y + 4); pdf.text(euro(reservation.depositPaymentMethod === "card" ? reservation.total : reservation.rentalTotal), 190, y + 4, { align: "right" });
  y += 28; pdf.setFont("helvetica", "bold"); pdf.setFontSize(11); pdf.setTextColor(accent); pdf.text("Détails de la prestation", 16, y); y += 8;
  pdf.setFont("helvetica", "normal"); pdf.setFontSize(9); pdf.setTextColor(ink);
  const detail = `Date de location : ${reservation.date.split("-").reverse().join("/")} | Livraison : ${reservation.deliveryTime} | Retrait : ${reservation.pickupTime} le lendemain. Les impressions différées sont livrées à l'adresse indiquée selon les tranches choisies.`;
  pdf.text(wrap(detail, 178), 16, y);
  y += 22; pdf.setFontSize(8); pdf.setTextColor(grey);
  pdf.text(wrap("Merci pour votre confiance. Cette facture est générée automatiquement après confirmation du paiement Stripe. Le contrat signé est joint à cet e-mail.", 178), 16, y);
  addFooter();
  return pdf;
}

export async function readPublicImageData(fileName) {
  const { readFile } = await import("node:fs/promises");
  const { join } = await import("node:path");
  return `data:image/png;base64,${(await readFile(join(process.cwd(), "public", fileName))).toString("base64")}`;
}
