import { redirect } from "next/navigation";

// La boutique publique est mise en pause. Les liens déjà enregistrés restent
// fonctionnels et renvoient vers l’accueil au lieu d’afficher une page inactive.
export default function BoutiquePage() {
  redirect("/");
}
