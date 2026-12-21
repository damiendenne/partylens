const { app, BrowserWindow, Menu, ipcMain, safeStorage } = require("electron");
const path = require("node:path");
const fs = require("node:fs");

const ADMIN_EMAILS = new Set(["damiendenne.nicolastual@outlook.fr", "contact@partylens.fr"]);
const SITE_ORIGIN = "https://www.partylens.fr";
const SESSION_PATH = () => path.join(app.getPath("userData"), "session.dat");
let session = null;

function decodeToken(token) {
  try { return JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString("utf8")); }
  catch { return null; }
}

function isAllowed(payload) {
  const email = String(payload?.email || "").toLowerCase();
  return payload?.admin === true || (payload?.email_verified === true && ADMIN_EMAILS.has(email));
}

function writeRefreshToken(token) {
  if (!safeStorage.isEncryptionAvailable()) throw new Error("Le stockage sécurisé de Windows n’est pas disponible.");
  fs.mkdirSync(path.dirname(SESSION_PATH()), { recursive: true });
  fs.writeFileSync(SESSION_PATH(), safeStorage.encryptString(token).toString("base64"), { encoding: "utf8", mode: 0o600 });
}

function removeSavedSession() {
  session = null;
  try { fs.rmSync(SESSION_PATH(), { force: true }); } catch {}
}

async function exchangeRefreshToken(refreshToken) {
  const response = await fetch(`${SITE_ORIGIN}/api/desktop-auth`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "refresh", refreshToken }),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Session expirée. Reconnecte-toi à PartyLens.");
  return { idToken: data.idToken, refreshToken: data.refreshToken || refreshToken, expiresAt: Date.now() + Number(data.expiresIn || 3600) * 1000 };
}

async function assertAdmin(nextSession) {
  const payload = decodeToken(nextSession.idToken);
  if (!isAllowed(payload)) throw new Error(payload?.email_verified === false
    ? "Vérifie d’abord ton adresse e-mail PartyLens, puis reconnecte-toi."
    : "Ce compte n’a pas les droits nécessaires pour gérer l’agenda.");
  nextSession.user = { email: payload.email, uid: payload.user_id || payload.sub };
  return nextSession;
}

async function saveSession(nextSession) {
  session = await assertAdmin(nextSession);
  writeRefreshToken(session.refreshToken);
  return { email: session.user.email };
}

async function ensureSession() {
  if (!session) throw new Error("Connecte-toi pour accéder à l’agenda.");
  if (session.expiresAt - Date.now() < 60_000) {
    session = await exchangeRefreshToken(session.refreshToken);
    await assertAdmin(session);
    writeRefreshToken(session.refreshToken);
  }
  return session;
}

async function readAgenda() {
  const authSession = await ensureSession();
  const response = await fetch(`${SITE_ORIGIN}/api/desktop-agenda`, {
    headers: { Authorization: `Bearer ${authSession.idToken}` },
    cache: "no-store",
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Impossible de charger les données de l’agenda.");
  return { ...data, user: authSession.user };
}

async function postSiteApi(route, body, method = "POST") {
  const authSession = await ensureSession();
  const response = await fetch(`${SITE_ORIGIN}${route}`, {
    method,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${authSession.idToken}` },
    body: JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "L’opération a échoué.");
  return data;
}

async function signIn(email, password) {
  const response = await fetch(`${SITE_ORIGIN}/api/desktop-auth`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "login", email: email.trim(), password }),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "La connexion à PartyLens a échoué.");
  return saveSession({ idToken: data.idToken, refreshToken: data.refreshToken, expiresAt: Date.now() + Number(data.expiresIn || 3600) * 1000 });
}

async function restoreSession() {
  try {
    if (!fs.existsSync(SESSION_PATH()) || !safeStorage.isEncryptionAvailable()) return null;
    const encrypted = Buffer.from(fs.readFileSync(SESSION_PATH(), "utf8"), "base64");
    const refreshToken = safeStorage.decryptString(encrypted);
    session = await exchangeRefreshToken(refreshToken);
    await assertAdmin(session);
    writeRefreshToken(session.refreshToken);
    return { email: session.user.email };
  } catch { removeSavedSession(); return null; }
}

function registerIpc() {
  ipcMain.handle("auth:restore", restoreSession);
  ipcMain.handle("auth:login", (_event, input) => signIn(String(input.email || ""), String(input.password || "")));
  ipcMain.handle("auth:logout", () => { removeSavedSession(); return true; });
  ipcMain.handle("agenda:read", readAgenda);
  ipcMain.handle("agenda:availability:create", (_event, body) => postSiteApi("/api/photobooth-availability", body));
  ipcMain.handle("agenda:availability:delete", (_event, body) => postSiteApi("/api/photobooth-availability", body, "DELETE"));
  ipcMain.handle("agenda:reservation:update", (_event, body) => postSiteApi("/api/photobooth-reservation/status", body));
}

function createWindow() {
  const window = new BrowserWindow({
    width: 1440, height: 960, minWidth: 1024, minHeight: 700,
    title: "PartyLens Agenda photobooth", backgroundColor: "#0f071e",
    autoHideMenuBar: true, icon: path.join(__dirname, "assets", "partylens.ico"),
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true, nodeIntegration: false, sandbox: true, webSecurity: true,
    },
  });
  window.loadFile(path.join(__dirname, "src", "index.html"));
  return window;
}

app.whenReady().then(() => {
  registerIpc();
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: "PartyLens Agenda", submenu: [{ role: "quit", label: "Quitter" }] },
    { label: "Affichage", submenu: [{ label: "Actualiser", accelerator: "CmdOrCtrl+R", click: (_item, window) => window?.webContents.reload() }, { role: "togglefullscreen", label: "Plein écran" }] },
  ]));
  createWindow();
  app.on("activate", () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});

app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
