import { redirect } from "next/navigation";

// Ancienne adresse de connexion. /admin restaure la session Firebase.
export default function LegacyDashboard() {
  redirect("/admin");
}
