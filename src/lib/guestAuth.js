import { signInAnonymously } from "firebase/auth";
import { auth } from "@/lib/firebase";

let anonymousSignIn;

export async function ensureGuestSession() {
  if (auth.currentUser) return auth.currentUser;
  if (!anonymousSignIn) {
    anonymousSignIn = signInAnonymously(auth).finally(() => {
      anonymousSignIn = null;
    });
  }
  return (await anonymousSignIn).user;
}
