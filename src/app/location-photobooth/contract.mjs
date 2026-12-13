export const version = "2026-12-11.1";
export function signingData(data) {
  const fields = ["date", "name", "email", "phone", "address", "deliveryTime", "pickupTime",
    "projector", "printsQuantity", "depositPaymentMethod", "routeMinutes",
    "contractName", "contractApproval", "contractAccepted", "contractSignature"];
  return JSON.stringify([version, ...fields.map(key => data[key])]);
}
export const asDate = (value) => {
  if (value && typeof value.toDate === "function") return value.toDate();
  if (value && typeof value === "object" && Number.isFinite(value.seconds)) return new Date(value.seconds * 1000);
  return value instanceof Date ? value : new Date(value);
};
export const parisDate = (time) => {
  const date = asDate(time);
  return Number.isNaN(date.getTime()) ? "Date non disponible" : date.toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" });
};
export const approved = (value) => typeof value === "string" && value.length <= 60 &&
  /^lu\s+et\s+approuve$/.test(value.normalize("NFD").replace(/\p{M}/gu, "").trim().replace(/\s+/g, " ").toLowerCase());

export function clauses({ form, deliveryFee, rentalTotal, total, minutes }) {
  const options = [];
  if (form.projector) options.push("Vidéoprojecteur PartyLens (+50 €).");
  if (form.printsQuantity > 0) options.push(`Impressions différées : ${form.printsQuantity} photos (+${form.printsQuantity * 0.2} €), livrées à domicile après l’événement. Les tranches de 100 non utilisées sont remboursées après vérification.`);
  const drive = [minutes >= 60 && Math.floor(minutes / 60) + " h", minutes % 60 > 0 && minutes % 60 + " min"].filter(Boolean).join(" ") || "0 min";
  return [
    ["Parties et capacité", `PartyLens France, micro-entreprise exploitée par Damien Denne, SIRET 10456039600012, 30 Trouhel, 44460 Fégréac, loue le matériel au client identifié en tête de ce contrat. Le client déclare être majeur, avoir la capacité de contracter et fournir des informations exactes. Contact : contact@partylens.fr ou 07 87 01 60 77. Assurance indiquée par le loueur : Pacifica, contrat n° 000010669546906.`, ["1103", "1104"]],
    ["Objet de la location", "PartyLens livre, installe et récupère le photobooth numérique, son iPad 9 et ses accessoires. Le matériel reste la propriété de PartyLens. Le client ne peut pas le prêter, le déplacer ou le sous-louer sans accord écrit.", ["1709", "1713"]],
    ["Date, durée et horaires", `La location dure 24 heures à compter de la livraison à ${form.deliveryTime}. Le retrait est prévu le lendemain à ${form.pickupTime} à la même adresse. Le client ou son représentant doit être présent à ces deux rendez-vous. Toute modification nécessite l’accord de PartyLens.`, ["1103"]],
    ["Livraison et trajet", `Trajet aller estimé depuis Fégréac : ${drive}. Le forfait obligatoire de livraison, installation et récupération est de ${deliveryFee} €. Le barème est de 15 € jusqu’à 30 min de route, 30 € au-delà et jusqu’à 1 h, puis 45 € jusqu’à 1 h 30. Au-delà, l’accord préalable du livreur est nécessaire. Le client assure l’accès au lieu. En cas d’empêchement, les parties se préviennent sans délai.`, ["1104", "1218"]],
    ["Matériel et prestations retenues", ["Le matériel reste à l’adresse convenue dans un espace sec, stable et accessible. La location inclut l’espace invité PartyLens et une clé USB offerte avec les souvenirs numériques.", ...options].join(" "), ["L221-5"]],
    ["Prix et paiement intégral", `Location de 24 h : 159 €. Forfait de déplacement et installation : ${deliveryFee} €. ${options.length ? "Les prestations supplémentaires sont détaillées à l’article 5. " : ""}Total hors dépôt de garantie : ${rentalTotal} €. Montant à régler en ligne : ${total} €. Ces montants incluent toutes les taxes applicables. La date est réservée après validation du contrat et encaissement intégral du montant dû en ligne.`, ["L111-1", "L221-5"]],
    ["Dépôt de garantie (caution)", `Le dépôt de garantie de 300 € est ${form.depositPaymentMethod === "card" ? "inclus dans le paiement par carte, puis remboursé" : "remis par chèque à la livraison, puis restitué"} sous 14 jours maximum après restitution sans dommage. Si des réparations doivent être évaluées, le délai maximal est d’un mois. Toute retenue est justifiée et le solde est restitué. Le montant et les délais sont contractuels. L’article 1915 définit le dépôt en général et ne fixe pas ces conditions.`, ["1103", "1915"]],
    ["Garde et interdictions", "Dès la remise et jusqu’au retrait, le client protège le matériel contre le vol, la perte, l’eau, le feu, les chocs et les manipulations inappropriées. Il est interdit de poser des aliments, des boissons ou tout liquide sur le matériel ou à proximité. Les références relatives aux dommages causés à autrui concernent la responsabilité extracontractuelle.", ["1240", "1241"]],
    ["Perte, vol et dégradation", "Le client vérifie l’état du matériel à la livraison et au retrait avec le livreur et signale immédiatement tout incident. Il répond des dommages qui lui sont imputables, notamment lors de l’utilisation par ses invités. Pour une casse réparable, seul le coût justifié de réparation est dû. En cas de perte, vol ou casse irréparable, la retenue peut atteindre la totalité du dépôt dans la limite du préjudice justifié. Un complément peut être demandé sur justificatifs si le préjudice dépasse le dépôt.", ["1231-1", "1231-2", "1353"]],
    ["Retard de restitution", "En cas de retard imputable au client et non accepté par le livreur, le forfait prévu est de 159 € par tranche de 24 heures commencée, sous réserve des conditions légales applicables. Il ne s’applique pas si le livreur confirme l’impossibilité de restituer le matériel. Ce tarif est contractuel.", ["1217", "1231-1", "1231-5"]],
    ["Annulation et rétractation", "Le client peut annuler à tout moment par e-mail à contact@partylens.fr. Avant l’arrivée du livreur, les sommes versées sont intégralement remboursées. Si le livreur est déjà sur place, seuls les frais de livraison et d’installation restent dus, sous réserve des droits légaux du client. L’annulation commerciale ne limite pas le droit légal de rétractation lorsqu’il existe. La seule indication d’une date ne suffit pas à exclure ce droit. L’exception du 12° ci-dessous suppose que la prestation relève de son champ.", ["L221-5", "L221-18", "L221-28"]],
    ["Réclamation et médiation", "Adresser d’abord une réclamation écrite à contact@partylens.fr. En cas de litige non résolu, le consommateur peut saisir gratuitement le médiateur compétent. Coordonnées communiquées par PartyLens : AMBO, Association de Médiateurs Bretagne Ouest, 112 rue Colbert, B37, 56100 Lorient, mediation@ambo.bzh, 06 71 90 24 25, www.mediation-consommation.ambo.bzh.", ["L612-1", "L616-1"]],
    ["Données personnelles", "PartyLens traite les coordonnées et informations de commande pour exécuter la location, organiser la livraison et gérer le paiement. Le nom saisi, le tracé, la mention d’approbation, la validation par e-mail, la date et l’adresse IP servent à établir la preuve de l’accord. Les prestataires techniques reçoivent les informations nécessaires à leur intervention. La conservation tient compte des obligations légales et des délais de prescription. Contact pour exercer ses droits : contact@partylens.fr. Une réclamation peut être adressée à la CNIL.", ["rgpd5", "rgpd13"]],
    ["Écrit et signature électroniques", "Le locataire relit le document, saisit ses nom et prénom et sa mention d’approbation, dessine sa signature et accepte les documents indiqués. Le code confirme l’accès à l’adresse e-mail. Le client peut télécharger et imprimer son exemplaire. Ce procédé ne revendique pas la qualification de signature électronique qualifiée au sens du règlement eIDAS (UE) n° 910/2014.", ["1366", "1367"]],
    ["Droit applicable et clauses abusives", "Le contrat est soumis au droit français sous réserve des protections impératives applicables au consommateur. Aucune stipulation ne peut priver le client de ses droits légaux ou créer un déséquilibre significatif à son détriment.", ["L212-1", "R212-1", "R212-2"]],
  ];
}
