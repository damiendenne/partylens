export function isAdminUser(claims) {
  return claims?.admin === true || (
    claims?.email_verified === true &&
    ['damiendenne.nicolastual@outlook.fr', 'contact@partylens.fr'].includes(String(claims.email || '').toLowerCase())
  );
}

// The client uses the same token fields as the API. The server still checks every request.
export async function hasAdminAccess(user) {
  if (!user || user.isAnonymous) return false;
  const token = await user.getIdTokenResult().catch(() => null);
  return isAdminUser(token?.claims);
}

export function canManageEvent(event, uid) {
  return Boolean(uid && (event?.userId === uid ||
    (Array.isArray(event?.collaborators) && event.collaborators.includes(uid))));
}

