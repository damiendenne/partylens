// Ne pas télécharger Google Fonts pendant le build : cela bloquait les
// compilations lorsque fonts.googleapis.com était momentanément inaccessible.
// Le navigateur utilisera Cookie si elle est installée, puis une cursive
// disponible localement en solution de secours.
export const cookie = {
  variable: 'font-title-fallback'
};
