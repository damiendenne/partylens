export function isAdminUser(claims) {
  return claims?.admin === true || (
    claims?.email_verified === true &&
    ['damiendenne.nicolastual@outlook.fr', 'contact@partylens.fr'].includes(String(claims.email || '').toLowerCase())
  );
}

// The client uses the same token fields as the API. The server still checks every request.
export async function hasAdminAccess(user) {
  if (!user || user.isAnonymous) return false;
  // Firebase may keep an older ID token in the browser after the account's
  // email verification/admin claims have changed. Refresh before deciding to
  // redirect, otherwise an authorized account can be sent back to /admin.
  await user.reload().catch(() => {});
  const token = await user.getIdTokenResult(true).catch(() => null);
  return isAdminUser(token?.claims);
}

export function canManageEvent(event, uid) {
  return Boolean(uid && (event?.userId === uid ||
    (Array.isArray(event?.collaborators) && event.collaborators.includes(uid))));
}

