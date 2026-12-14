"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { useParams, usePathname } from "next/navigation";
import Link from "next/link";
import { db } from "@/lib/firebase";

const EventContext = createContext(null);
export const useEventData = () => useContext(EventContext);

// Wait for a valid event before starting a camera or subscribing to its media.
export default function EventBoundary({ children }) {
  const { eventId } = useParams();
  const pathname = usePathname();
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    return onSnapshot(doc(db, "events", eventId), snapshot => {
      if (snapshot.exists()) {
        const event = snapshot.data();
        const expiry = event.demoExpiresAt?.toDate?.() || (event.demoExpiresAt ? new Date(event.demoExpiresAt) : null);
        const isGuestExperience = pathname.startsWith('/event/') || pathname.startsWith('/photobooth/');
        if (isGuestExperience && event.plan === 'DEMO' && (!expiry || expiry.getTime() <= Date.now())) {
          setResult({ eventId, error: "La période d’essai de cette soirée est terminée. Contacte l’organisateur pour la réactiver." });
          return;
        }
        const restrictedFeature = pathname.startsWith('/admin/') && pathname.endsWith('/live')
          ? 'slideshow'
          : pathname.endsWith('/gallery')
            ? 'gallery'
            : pathname.endsWith('/guestbook')
              ? 'guestbook'
              : null;
        if (event.plan === 'DEMO' && restrictedFeature && (
          restrictedFeature === 'slideshow' || event.guestOptions?.[restrictedFeature] === false
        )) {
          setResult({ eventId, error: "Cette fonctionnalité n’est pas incluse dans l’essai gratuit." });
          return;
        }
        setResult({ eventId, event });
      }
      else setResult({ eventId, error: "Événement introuvable. Vérifie le lien auprès de l’organisateur." });
    }, () => setResult({ eventId, error: "Impossible de charger l’événement. Vérifie ta connexion." }));
  }, [eventId, attempt, pathname]);

  if (result?.eventId !== eventId) return <main className="grid min-h-screen place-items-center" role="status">Ouverture de l’événement…</main>;
  if (result.error) return (
    <main className="grid min-h-screen place-items-center p-6 text-center">
      <div>
        <h1 className="mb-4 text-2xl font-bold">Événement indisponible</h1>
        <p role="alert">{result.error}</p>
        <div className="mt-6 flex items-center justify-center gap-6">
          <button type="button" className="rounded-xl bg-[#D080A0] px-5 py-3 font-bold" onClick={() => { setResult(null); setAttempt(n => n + 1); }}>Réessayer</button>
          <Link className="underline" href="/">Accueil</Link>
        </div>
      </div>
    </main>
  );
  return <EventContext.Provider key={eventId} value={result.event}>{children}</EventContext.Provider>;
}

