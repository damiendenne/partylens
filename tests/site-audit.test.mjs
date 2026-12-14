import test from 'node:test';
import assert from 'node:assert/strict';
import { sendContractMail, verifyContractSmtp } from '../src/lib/contractMail.mjs';
import { accountDestination, localRedirect, authLink } from '../src/lib/authNavigation.mjs';
import { isActiveReservation, validDate, validTransition, matchesPendingPayment, matchesHold } from '../src/lib/reservations.mjs';
import { isAdminUser, hasAdminAccess, canManageEvent } from '../src/lib/access.mjs';

test('La connexion conserve la destination locale sans boucle', () => {
  for (const unsafe of ['//example.com', '/\\example.com', '/x/..//ailleurs', '/login?demo=true', '/register', 'https://example.com', null, 1]) {
    assert.equal(localRedirect(unsafe), '');
  }
  const redirect = '/location-photobooth?auth_return=1#date';
  const params = new URLSearchParams({ redirect, demo: 'true' });
  assert.equal(accountDestination('test@example.com', {}, params), redirect);
  const target = new URL(authLink('/register', params, true), 'https://partylens.fr');
  assert.equal(target.searchParams.get('redirect'), redirect);
  assert.equal(target.searchParams.get('completeProfile'), '1');
  assert.equal(target.searchParams.get('demo'), 'true');
});

test('L’inscription respecte le choix d’essai, le forfait et le rattachement au DJ', () => {
  const dest = (data, params = '') => accountDestination('test@example.com', data, new URLSearchParams(params));
  const standalone = { isStandalone: true, plan: '' };
  assert.equal(dest(standalone), '/admin/plan-selection');
  assert.equal(dest(standalone, 'demo=true'), '/admin/plan-selection?trial=1');
  assert.equal(dest({ ...standalone, plan: 'PRO' }, 'demo=true'), '/admin');
  assert.equal(dest({ isStandalone: false }), '/admin');
});

test('La régie est réservée au propriétaire et aux collaborateurs désignés', () => {
  const event = {userId:'owner', collaborators:['other'], djCode:'DJ-001'};
  assert.equal(canManageEvent(event, 'owner'), true);
  assert.equal(canManageEvent(event, 'other'), true);
  assert.equal(canManageEvent(event, 'DJ-001'), false);
  assert.equal(canManageEvent({}, undefined), false);
});

test('La console attend une autorisation confirmée', async () => {
  assert.equal(isAdminUser({admin: true}), true);
  assert.equal(isAdminUser({admin: 'true'}), false);
  assert.equal(isAdminUser({email: 'contact@partylens.fr'}), false);
  assert.equal(isAdminUser({email: 'contact@partylens.fr', email_verified: true}), true);
  assert.equal(await hasAdminAccess({isAnonymous: true}), false);
  assert.equal(await hasAdminAccess({getIdTokenResult: async () => { throw new Error('offline'); }}), false);
  assert.equal(await hasAdminAccess({getIdTokenResult: async () => ({claims:{admin:true}})}), true);
});

test('Les dates impossibles ne sont pas reportées au mois suivant', () => {
  assert.equal(validDate('2028-02-29'), true);
  for (const date of ['2026-02-29','2026-04-31','2026-12-00','15/12/2026','2026-13-01',null]) {
    assert.equal(validDate(date), false);
  }
});

test('Une réservation en cours de paiement bloque la date sans validation manuelle', () => {
  for (const status of ['confirmed','pending','awaiting_payment']) assert.equal(isActiveReservation({status}), true);
  assert.equal(isActiveReservation({status:'cancelled'}), false);
  for (const status of ['confirmed', 'cancelled']) {
    assert.equal(validTransition('awaiting_payment', status), false);
    assert.equal(validTransition('pending', status), true);
    assert.equal(validTransition('cancelled', status), false);
  }
  assert.equal(validTransition('confirmed', 'confirmed'), false);
  assert.equal(validTransition('confirmed', 'cancelled'), true);
});

test('Un avis Stripe tardif ne peut pas libérer une autre réservation', () => {
  const booking = {date:'2026-12-21', paymentSessionId:'s1', status:'awaiting_payment', paymentStatus:'pending'};
  const slot = {status:'pending', reservationId:'r1', paymentSessionId:'s1'};
  assert.equal(matchesPendingPayment(booking, 's1', booking.date), true);
  assert.equal(matchesPendingPayment(booking, 's1', '2026-12-22'), false);
  assert.equal(matchesPendingPayment({...booking, paymentStatus:'paid'}, 's1', booking.date), false);
  assert.equal(matchesPendingPayment(booking, 's2', booking.date), false);
  assert.equal(matchesHold(slot, 's1', 'r1'), true);
  assert.equal(matchesHold(slot, 's1', 'r2'), false);
  assert.equal(matchesHold(slot, 's2', 'r1'), false);
  assert.equal(matchesHold({...slot, status:'reserved'}, 's1', 'r1'), false);
  assert.equal(matchesHold({status:'pending'}, undefined, undefined), false);
});

test('Relais OVH seul et identifiants de boîte cohérents', async () => {
  const env = { OVH_SMTP_USER: 'test@partylens.fr', OVH_SMTP_PASSWORD: 'test' };
  const smtp = ({auth}) => ({
    verify: async () => auth.user === env.OVH_SMTP_USER && auth.pass === env.OVH_SMTP_PASSWORD,
    sendMail: async mail => ({accepted:mail.to}),
  });
  assert.equal(await sendContractMail('test@example.org', '123456', env, smtp), 'ovh');
  assert.equal(await verifyContractSmtp(env, smtp), 'ok');
  assert.equal(await verifyContractSmtp({ OVH_IMAP_USER: env.OVH_SMTP_USER, OVH_SMTP_PASSWORD: 'test' }, smtp), 'missing');
});

