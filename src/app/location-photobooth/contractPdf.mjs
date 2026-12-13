import { jsPDF } from "jspdf";
import { legalTexts } from "./legalTexts.mjs";
import { asDate, clauses, parisDate, version } from "./contract.mjs";

export function buildContractPdf(order, signer, { logo, owner }) {
  const { form, date, rentalTotal, total } = order;
  const pdf = new jsPDF({ compress: true, putOnlyUsedFonts: true });
  pdf.setProperties({ title: "Contrat de location photobooth - PartyLens France" });
  const ink = "#271b2b", accent = "#922956", grey = "#574b59";
  const clean = s => String(s).replace(/[\u00a0\u202f]/g, " ").replace(/[\x00-\x1f]/g, " ");
  const font = (size, bold = false, color = ink) => {
    pdf.setFont("helvetica", bold ? "bold" : "normal");
    pdf.setFontSize(size);
    pdf.setTextColor(color);
  };
  let top = 0;
  function page() {
    if (top) pdf.addPage();
    pdf.addImage(logo, "PNG", 16, 9, 12, 11.4, "logo");
    font(11, true, accent);
    pdf.text("PartyLens France", 31, 16);
    font(9, false, grey);
    pdf.text("LOCATION PHOTOBOOTH    /    " + date.split("-").reverse().join("/"), 194, 16, {align:"right"});
    pdf.setDrawColor("#dbcad3").line(16, 23, 194, 23);
    top = 32;
  }
  function space(h) { if (top + h > 278) page(); }
  function paragraph(text, legal = false) {
    const size = legal ? 9.5 : 11, height = legal ? 4.55 : 5.3;
    font(size);
    const lines = pdf.splitTextToSize(clean(text), legal ? 172 : 178);
    if (lines.length < 6) space(lines.length * height);
    for (const line of lines) {
      space(height);
      font(size, false, legal ? grey : ink);
      if (legal) pdf.setDrawColor("#dfbdcd").line(16, top-3.4, 16, top+1.15);
      pdf.text(line, legal ? 21 : 16, top);
      top += height;
    }
    top += legal ? 1 : 2;
  }
  page();
  font(22, true);
  pdf.text("Contrat de location photobooth", 16, top+3);
  top += 14;
  paragraph("Locataire : " + form.name);
  paragraph("E-mail : " + form.email + "   /   Téléphone : " + form.phone);
  paragraph("Lieu de livraison : " + form.address);
  paragraph("Livraison le " + date.split("-").reverse().join("/") + " à " + form.deliveryTime + "   /   Retrait le lendemain à " + form.pickupTime);
  pdf.setFillColor("#f9edf3").roundedRect(16, top-3, 178, 13, 2, 2, "F");
  font(10, true, accent);
  pdf.text(`Location et prestations : ${rentalTotal} €     |     Caution : 300 €     |     À régler en ligne : ${total} €`, 20, top+5);
  top += 19;
  clauses(order).forEach(([title, body, ids], index) => {
    space(45);
    font(13, true, accent);
    pdf.text(`Article ${index+1} - ${title}`, 16, top);
    top += 7;
    paragraph(body);
    for (const id of ids) {
      const law = legalTexts[id];
      space(23);
      font(9.5, true, accent);
      pdf.textWithLink(law.title, 21, top, { url: law.url });
      top += 5;
      for (const part of law.body) paragraph(part, true);
      top += 3;
    }
    top += 5;
  });

  space(109);
  font(16, true);
  pdf.text("Signatures du contrat", 16, top);
  top += 6;
  const day = parisDate(signer.verifiedAt || signer.preparedAt);
  for (const [x, label, name, approval, image] of [
    [16, "LOUEUR   /   PARTYLENS FRANCE", "Damien Denne", "Lu et approuvé", owner],
    [107, "LOCATAIRE", signer.typedName || form.name, signer.approvalText, signer.signature],
  ]) {
    pdf.setDrawColor("#d4b8c5").roundedRect(x, top, 87, 81, 2, 2);
    font(10, true, accent);
    pdf.text(label, x+5, top+9);
    font(10, true);
    pdf.text(pdf.splitTextToSize(clean(name), 77), x+5, top+17);
    font(10);
    pdf.text("Date : " + day, x+5, top+38);
    pdf.text(approval || "Mention à compléter", x+5, top+45);
    if (image) pdf.addImage(image, "PNG", x+10, top+48, 67, image === owner ? 29 : 26.8);
    else pdf.text("Signature à compléter", x+5, top+62);
  }
  font(9, false, grey);
  const verifiedAt = signer.verifiedAt ? asDate(signer.verifiedAt) : null;
  pdf.text(verifiedAt && !Number.isNaN(verifiedAt.getTime())
    ? "Adresse e-mail vérifiée le " + verifiedAt.toLocaleString("fr-FR", {timeZone:"Europe/Paris"}) + " (Paris)."
    : "Projet avant validation par code e-mail. La réservation reste soumise au paiement.", 16, top+90);
  const pages = pdf.getNumberOfPages();
  for (let i=1; i<=pages; i++) {
    pdf.setPage(i);
    pdf.setDrawColor("#dbcad3").line(16, 282, 194, 282);
    font(8, false, grey);
    pdf.text("PartyLens France   /   " + version + "   /   Sources : DILA (LEGI), CNIL   /   Titres des textes cliquables", 16, 288);
    pdf.text(i + " / " + pages, 194, 288, {align:"right"});
  }
  return pdf;
}
