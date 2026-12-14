import { signInAnonymously } from "firebase/auth";
import { auth } from "@/lib/firebase";

let anonymousSignIn;

export async function ensureGuestSession() {
  // Firebase may still be restoring an existing account from local storage
  // when a guest action runs. Wait before falling back to anonymous auth,
  // otherwise that sign-in can replace the member's active session.
  await auth.authStateReady();
  if (auth.currentUser) return auth.currentUser;
  if (!anonymousSignIn) {
    anonymousSignIn = signInAnonymously(auth).finally(() => {
      anonymousSignIn = null;
    });
  }
  return (await anonymousSignIn).user;
}
