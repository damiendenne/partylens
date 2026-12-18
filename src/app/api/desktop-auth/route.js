import { admin } from "@/lib/firebaseAdmin";
import { isAdminUser } from "@/lib/apiAuth";
import { rateLimit } from "@/lib/rateLimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const FIREBASE_API_KEY = "AIzaSyCKa5VNoAl0L9mQK_Tbd0Y03_bnFrgy56g";
const FIREBASE_APP_ID = "1:242525466462:web:81ddb6c99c2b3c4d76e9cf";

async function createAppCheckToken() {
  const result = await admin.appCheck().createToken(FIREBASE_APP_ID);
  return result.token;
}

async function authResponse(action, body) {
  const appCheckToken = await createAppCheckToken();
  const isLogin = action === "login";
  const endpoint = isLogin
    ? `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${FIREBASE_API_KEY}`
    : `https://securetoken.googleapis.com/v1/token?key=${FIREBASE_API_KEY}`;
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": isLogin ? "application/json" : "application/x-www-form-urlencoded",
      "X-Firebase-AppCheck": appCheckToken,
    },
    body: isLogin
      ? JSON.stringify({ email: body.email.trim(), password: body.password, returnSecureToken: true })
      : new URLSearchParams({ grant_type: "refresh_token", refresh_token: body.refreshToken }),
    cache: "no-store",
  });
  const data = await response.json();

  if (!response.ok) {
    const message = ["INVALID_LOGIN_CREDENTIALS", "EMAIL_NOT_FOUND", "INVALID_PASSWORD"].includes(data.error?.message)
      ? "Adresse e-mail ou mot de passe PartyLens incorrect."
      : data.error?.message === "TOO_MANY_ATTEMPTS_TRY_LATER"
        ? "Trop d’essais. Attends un peu avant de réessayer."
        : "La connexion sécurisée à Firebase a échoué.";
    return Response.json({ error: message }, { status: response.status === 429 ? 429 : 401 });
  }

  const idToken = data.idToken || data.id_token;
  const claims = await admin.auth().verifyIdToken(idToken);
  if (!isAdminUser(claims)) {
    return Response.json({ error: claims.email_verified === false
      ? "Vérifie d’abord ton adresse e-mail PartyLens, puis reconnecte-toi."
      : "Ce compte n’a pas les droits nécessaires pour gérer l’agenda." }, { status: 403 });
  }

  return Response.json({
    idToken,
    refreshToken: data.refreshToken || data.refresh_token || body.refreshToken,
    expiresIn: Number(data.expiresIn || data.expires_in || 3600),
    user: { uid: claims.uid, email: claims.email },
  }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request) {
  const limited = rateLimit(request, "desktop-auth", 8, 60_000);
  if (limited) return limited;

  try {
    const body = await request.json();
    if (body.action === "login") {
      const email = String(body.email || "").trim();
      const password = String(body.password || "");
      if (!/^\S+@\S+\.\S+$/.test(email) || password.length < 1 || password.length > 1024) {
        return Response.json({ error: "Saisis ton adresse e-mail et ton mot de passe PartyLens." }, { status: 400 });
      }
      return await authResponse("login", { email, password });
    }
    if (body.action === "refresh" && typeof body.refreshToken === "string" && body.refreshToken.length <= 4096) {
      return await authResponse("refresh", body);
    }
    return Response.json({ error: "Demande de connexion invalide." }, { status: 400 });
  } catch (error) {
    console.error("Connexion de l’application de bureau impossible :", error);
    return Response.json({ error: "PartyLens n’a pas pu établir une connexion sécurisée avec Firebase." }, { status: 503 });
  }
}
