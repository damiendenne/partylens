const api = window.partyLensDesktop;
const root = document.getElementById("app");
const state = {
  user: null, data: { availability: [], reservations: [] }, month: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
  selectedDate: "", type: "unavailable", loading: false, saving: false, message: "", error: false,
};
const weekdays = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];
let pollTimer;

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
}
function dateId(date) { return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`; }
function dateLabel(value, options = { weekday: "long", day: "numeric", month: "long", year: "numeric" }) {
  return new Intl.DateTimeFormat("fr-FR", options).format(new Date(`${value}T12:00:00`));
}
function active(item) { return ["pending", "confirmed", "awaiting_payment"].includes(item.status); }
function byDate(a, b) { return String(a.date || "").localeCompare(String(b.date || "")); }
function availabilityAt(date) { return state.data.availability.find((item) => item.date === date || item.id === date); }
function reservationsAt(date) { return state.data.reservations.filter((item) => item.date === date && active(item)); }
function statusText(date) {
  const reservations = reservationsAt(date);
  if (reservations.some((item) => item.status === "confirmed")) return "Réservé";
  if (reservations.some((item) => item.status === "pending")) return "En attente";
  if (reservations.length) return "Paiement en cours";
  if (availabilityAt(date)) return availabilityAt(date).label || "Indisponible";
  return "Libre";
}
function saveDraft() {
  const values = {};
  root.querySelectorAll("[data-draft]").forEach((el) => { values[el.dataset.draft] = el.value; });
  return values;
}
function restoreDraft(values) {
  for (const [key, value] of Object.entries(values)) {
    const element = root.querySelector(`[data-draft="${key}"]`);
    if (element) element.value = value;
  }
}
function renderLogin(error = "") {
  root.innerHTML = `<main class="login-wrap"><form class="login-card" id="login-form"><div class="brand"><img class="logo" src="../assets/partylens.ico" alt=""><div><p class="eyebrow">Application Windows</p><h1>PartyLens Agenda</h1></div></div><h2 class="panel-title">Connexion à ton agenda</h2><p class="sub">Connecte-toi avec ton compte administrateur PartyLens. Les données restent synchronisées avec le site.</p><div class="field"><label for="email">Adresse e-mail</label><input id="email" name="email" type="email" autocomplete="username" required autofocus></div><div class="field"><label for="password">Mot de passe PartyLens</label><input id="password" name="password" type="password" autocomplete="current-password" required></div><p class="error-text" role="alert">${escapeHtml(error)}</p><button class="btn btn-primary full" type="submit" ${state.saving ? "disabled" : ""}>${state.saving ? "Connexion…" : "Se connecter"}</button><p class="footer-note">Connexion sécurisée · Synchronisation avec PartyLens</p></form></main>`;
}
function renderCalendar() {
  const year = state.month.getFullYear();
  const month = state.month.getMonth();
  const first = new Date(year, month, 1);
  const offset = (first.getDay() + 6) % 7;
  const length = new Date(year, month + 1, 0).getDate();
  const cells = Math.ceil((offset + length) / 7) * 7;
  let html = "";
  for (let index = 0; index < cells; index += 1) {
    const day = index - offset + 1;
    if (day < 1 || day > length) { html += '<div class="day other" aria-hidden="true"></div>'; continue; }
    const date = dateId(new Date(year, month, day));
    const reservations = reservationsAt(date);
    const pending = reservations.some((item) => item.status === "pending");
    const hasEvent = reservations.length || availabilityAt(date);
    const style = pending ? "pending" : hasEvent ? "reserved" : "free";
    const content = reservations[0]?.name || availabilityAt(date)?.label || "";
    const time = reservations[0]?.deliveryTime || "";
    html += `<button class="day ${style} ${state.selectedDate === date ? "selected" : ""}" data-action="select-date" data-date="${date}" title="${escapeHtml(statusText(date))}"><span class="day-num">${day}</span>${hasEvent ? `<span class="day-label">${escapeHtml(content)}${time ? `<br>${escapeHtml(time)}` : ""}${reservations.length > 1 ? `<br>+${reservations.length - 1} autre(s)` : ""}</span>` : ""}</button>`;
  }
  return `<section class="panel calendar-panel"><div class="monthbar"><button class="icon-btn" data-action="prev-month" aria-label="Mois précédent">‹</button><h3>${dateLabel(`${year}-${String(month + 1).padStart(2, "0")}-01`, { month: "long", year: "numeric" })}</h3><button class="icon-btn" data-action="next-month" aria-label="Mois suivant">›</button></div><div class="weekdays">${weekdays.map((day) => `<div>${day}</div>`).join("")}</div><div class="days">${html}</div><div class="legend"><span><i></i>Libre</span><span><i class="pink"></i>Réservé</span><span><i class="yellow"></i>En attente</span></div></section>`;
}
function renderBookingForm() {
  const date = state.selectedDate || dateId(new Date());
  return `<section class="panel form-panel"><h3 class="panel-title">Ajouter à l’agenda</h3><p class="sub">Sélectionne une date pour la bloquer ou enregistrer une location directe.</p><form id="availability-form"><div class="field"><label for="booking-date">Date</label><input id="booking-date" data-draft="date" type="date" value="${date}" required></div><div class="type-switch"><button type="button" class="btn ${state.type === "unavailable" ? "active" : ""}" data-action="set-type" data-type="unavailable">Bloquer</button><button type="button" class="btn ${state.type === "rental" ? "active" : ""}" data-action="set-type" data-type="rental">Location</button></div>${state.type === "unavailable" ? `<div class="field"><label for="block-label">Motif</label><input id="block-label" data-draft="label" placeholder="Ex. indisponible"></div>` : `<div class="form-grid"><div class="field wide"><label for="booking-name">Nom du client</label><input id="booking-name" data-draft="name" required></div><div class="field"><label for="booking-email">E-mail</label><input id="booking-email" data-draft="email" type="email" required></div><div class="field"><label for="booking-phone">Téléphone</label><input id="booking-phone" data-draft="phone" type="tel" required></div><div class="field wide"><label for="booking-address">Adresse complète</label><textarea id="booking-address" data-draft="address" required></textarea></div><div class="field"><label for="delivery-time">Livraison</label><input id="delivery-time" data-draft="deliveryTime" type="time" value="10:00"></div><div class="field"><label for="pickup-time">Retrait J+1</label><input id="pickup-time" data-draft="pickupTime" type="time" value="10:00"></div><div class="field wide"><label for="payment-status">Paiement</label><select id="payment-status" data-draft="paymentStatus"><option value="unpaid">Non payé</option><option value="paid">Déjà payé</option></select></div></div>`}<button class="btn btn-primary full" type="submit" ${state.saving ? "disabled" : ""}>${state.saving ? "Enregistrement…" : state.type === "rental" ? "Ajouter la location" : "Bloquer la date"}</button></form></section>`;
}
function bookingCard(item, pending = false) {
  const date = item.date || "";
  const detail = [item.address, item.phone, item.email].filter(Boolean).map(escapeHtml).join(" · ");
  const stateLabel = item.paymentStatus === "paid" ? "Payé" : item.paymentStatus === "unpaid" ? "Non payé" : "Paiement en cours";
  const actions = pending
    ? `<button class="btn btn-primary" data-action="reservation-status" data-id="${escapeHtml(item.id)}" data-status="confirmed">Confirmer</button><button class="btn btn-danger" data-action="reservation-status" data-id="${escapeHtml(item.id)}" data-status="cancelled">Refuser</button>`
    : item.manual
      ? `<button class="btn btn-danger" data-action="remove-manual" data-id="${escapeHtml(item.id)}" data-date="${escapeHtml(date)}">Supprimer</button>`
      : `<button class="btn btn-danger" data-action="reservation-status" data-id="${escapeHtml(item.id)}" data-status="cancelled">Annuler</button>`;
  return `<article class="booking"><div class="booking-title"><strong>${escapeHtml(item.name || (item.manual ? "Indisponible" : "Réservation photobooth"))}</strong><span class="booking-date">${date ? escapeHtml(dateLabel(date, { weekday: "short", day: "numeric", month: "short" })) : "Date inconnue"}</span></div><div class="booking-info"><span>Livraison ${escapeHtml(item.deliveryTime || "10:00")} · retrait ${escapeHtml(item.pickupTime || item.deliveryTime || "10:00")}</span><span>${escapeHtml(stateLabel)} · ${Number(item.rentalPrice || 159)} €</span>${detail ? `<span class="wide">${detail}</span>` : ""}</div><div class="booking-actions">${actions}</div></article>`;
}
function renderLists() {
  const reservations = [...state.data.reservations].filter(active).sort(byDate);
  const pending = reservations.filter((item) => item.status === "pending");
  const confirmed = reservations.filter((item) => item.status === "confirmed");
  return `<div class="lower"><section class="panel list-panel"><div class="list-header"><h3 class="panel-title">Demandes à traiter</h3><span class="count">${pending.length} en attente</span></div>${pending.length ? pending.map((item) => bookingCard(item, true)).join("") : '<div class="empty">Aucune demande en attente.</div>'}</section><section class="panel list-panel"><div class="list-header"><h3 class="panel-title">Réservations confirmées</h3><span class="count count-confirmed">${confirmed.length} confirmée(s)</span></div>${confirmed.length ? confirmed.map((item) => bookingCard(item)).join("") : '<div class="empty">Aucune réservation confirmée.</div>'}</section></div>`;
}
function renderDetails() {
  if (!state.selectedDate) return "";
  const date = state.selectedDate;
  const bookings = reservationsAt(date);
  const block = availabilityAt(date);
  const records = bookings.map((item) => bookingCard(item, item.status === "pending"));
  const canRemoveBlock = block?.manual;
  const remove = canRemoveBlock ? `<button class="btn btn-danger" data-action="remove-block" data-date="${date}" data-id="${escapeHtml(block.reservationId || "")}">Libérer cette date</button>` : "";
  return `<section class="panel detail"><div class="list-header"><div><p class="eyebrow">${escapeHtml(statusText(date))}</p><h3>${escapeHtml(dateLabel(date))}</h3></div><button class="btn btn-quiet" data-action="clear-date">Fermer</button></div>${records.length ? `<div class="detail-list">${records.join("")}</div>` : block ? `<p class="sub">${escapeHtml(block.label || "Indisponible")}</p>` : '<p class="sub">Aucune réservation pour cette date.</p>'}${remove}</section>`;
}
function render() {
  if (!state.user) { renderLogin(state.message); return; }
  const draft = saveDraft();
  root.innerHTML = `<main class="shell"><header class="topbar"><div class="brand"><img class="logo" src="../assets/partylens.ico" alt=""><div><p class="eyebrow">Espace privé · synchronisé</p><h1>Agenda photobooth</h1></div></div><div class="top-actions"><span class="user-label">${escapeHtml(state.user.email)}</span><button class="btn" data-action="refresh">↻ Actualiser</button><button class="btn btn-quiet" data-action="logout">Déconnexion</button></div></header><section class="hero"><div><h2>Réservations et disponibilités</h2><p>Les données se synchronisent avec l’agenda PartyLens du site.</p></div><span class="sync"><i class="sync-dot"></i> Connecté · actualisation automatique</span></section>${state.message ? `<div class="notice ${state.error ? "error" : ""}" role="status">${escapeHtml(state.message)}<button class="btn btn-quiet" data-action="clear-message">Fermer</button></div>` : ""}<div class="layout">${renderCalendar()}<div class="side">${renderBookingForm()}</div></div>${renderDetails()}${renderLists()}</main>`;
  restoreDraft(draft);
}
async function loadData({ quiet = false } = {}) {
  if (state.loading || !state.user) return;
  state.loading = true;
  try {
    const data = await api.readAgenda();
    state.data = data;
    state.error = false;
    if (!quiet) state.message = "Agenda actualisé avec le site PartyLens.";
    render();
  } catch (error) {
    state.message = error.message || "La synchronisation a échoué.";
    state.error = true;
    render();
  } finally { state.loading = false; }
}
async function refreshSession() {
  const session = await api.restoreSession();
  if (session) {
    state.user = session;
    render();
    await loadData({ quiet: true });
    clearInterval(pollTimer);
    pollTimer = setInterval(() => loadData({ quiet: true }), 20_000);
  } else renderLogin();
}
root.addEventListener("submit", async (event) => {
  if (event.target.id === "login-form") {
    event.preventDefault();
    const email = event.target.elements.email.value;
    const password = event.target.elements.password.value;
    state.saving = true;
    renderLogin();
    try {
      state.user = await api.login(email, password);
      state.message = "Connexion réussie.";
      state.error = false;
      render();
      await loadData({ quiet: true });
      pollTimer = setInterval(() => loadData({ quiet: true }), 20_000);
    } catch (error) {
      state.saving = false;
      renderLogin(error.message || "La connexion a échoué.");
    }
    return;
  }
  if (event.target.id === "availability-form") {
    event.preventDefault();
    const form = event.target;
    const date = form.querySelector("[data-draft=date]").value;
    if (!date) return;
    state.saving = true;
    render();
    try {
      if (state.type === "rental") {
        const val = (key) => form.querySelector(`[data-draft="${key}"]`)?.value || "";
        await api.createAvailability({ date, type: "rental", booking: { name: val("name"), email: val("email"), phone: val("phone"), address: val("address"), deliveryTime: val("deliveryTime"), pickupTime: val("pickupTime"), paymentStatus: val("paymentStatus") } });
        state.message = "Location ajoutée et synchronisée.";
      } else {
        const label = form.querySelector('[data-draft="label"]')?.value || "Indisponible";
        await api.createAvailability({ date, type: "unavailable", label });
        state.message = "Date bloquée et synchronisée.";
      }
      state.error = false;
      state.saving = false;
      await loadData({ quiet: true });
    } catch (error) {
      state.saving = false;
      state.message = error.message || "L’enregistrement a échoué.";
      state.error = true;
      render();
    }
  }
});
root.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-action]");
  if (!button) return;
  const action = button.dataset.action;
  if (action === "prev-month") state.month = new Date(state.month.getFullYear(), state.month.getMonth() - 1, 1);
  else if (action === "next-month") state.month = new Date(state.month.getFullYear(), state.month.getMonth() + 1, 1);
  else if (action === "select-date") { state.selectedDate = button.dataset.date; state.message = ""; }
  else if (action === "clear-date") state.selectedDate = "";
  else if (action === "set-type") state.type = button.dataset.type;
  else if (action === "clear-message") state.message = "";
  else if (action === "refresh") { state.message = "Synchronisation en cours…"; render(); await loadData(); return; }
  else if (action === "logout") { clearInterval(pollTimer); await api.logout(); state.user = null; state.data = { availability: [], reservations: [] }; state.message = ""; renderLogin(); return; }
  else if (action === "reservation-status") {
    if (button.dataset.status === "cancelled" && !window.confirm("Confirmer le refus ou l’annulation de cette réservation ?")) return;
    state.saving = true; render();
    try {
      const result = await api.updateReservation({ reservationId: button.dataset.id, status: button.dataset.status });
      state.message = `${button.dataset.status === "confirmed" ? "Réservation confirmée" : "Réservation annulée"}.${result.emailSent ? " E-mail envoyé." : " L’e-mail n’a pas pu être envoyé."}`;
      state.error = false;
      await loadData({ quiet: true });
    } catch (error) { state.message = error.message; state.error = true; }
    state.saving = false; render(); return;
  } else if (action === "remove-manual" || action === "remove-block") {
    if (!window.confirm("Supprimer cette entrée manuelle et libérer la date ?")) return;
    state.saving = true; render();
    try {
      await api.deleteAvailability({ date: button.dataset.date, reservationId: button.dataset.id || null });
      state.message = "Entrée supprimée et date libérée.";
      state.error = false;
      await loadData({ quiet: true });
    } catch (error) { state.message = error.message; state.error = true; }
    state.saving = false; render(); return;
  }
  render();
});

renderLogin();
refreshSession().catch(() => renderLogin("Impossible de vérifier la session. Vérifie ta connexion Internet."));

