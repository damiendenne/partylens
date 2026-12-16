const adminEmails = ['damiendenne.nicolastual@outlook.fr', 'contact@partylens.fr'];

export function isAdminUser(claims) {
  return claims?.admin === true || (
    claims?.email_verified === true &&
    adminEmails.includes(String(claims.email || '').toLowerCase())
  );
}

export async function adminAccessStatus(user) {
  if (!user || user.isAnonymous) return 'denied';
  try {
    // The verification link may have been opened in another tab or device.
    await user.reload?.();
    const { claims } = await user.getIdTokenResult(true);
    if (isAdminUser(claims)) return 'allowed';
    return adminEmails.includes(String(claims.email || '').toLowerCase()) ? 'verify' : 'denied';
  } catch {
    return 'unavailable';
  }
}

export async function hasAdminAccess(user) {
  return (await adminAccessStatus(user)) === 'allowed';
}

export function canManageEvent(event, uid) {
  return Boolean(uid && (event?.userId === uid ||
    (Array.isArray(event?.collaborators) && event.collaborators.includes(uid))));
}

