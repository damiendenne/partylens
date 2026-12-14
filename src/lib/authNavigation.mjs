// Only return to this site, including after Firebase sign-in in another window.
export function localRedirect(value) {
  if (typeof value !== 'string' || !value.startsWith('/') || /^\/[/\\]/.test(value) || /[\u0000-\u001f]/.test(value)) return '';
  const url = new URL(value, 'https://partylens.fr');
  if (url.pathname.startsWith('//') || ['/login', '/register'].includes(url.pathname)) return '';
  return url.pathname + url.search + url.hash;
}

export function accountDestination(email, profile, params) {
  const redirect = localRedirect(params.get('redirect'));
  if (redirect) return redirect;
  if (email?.trim().toLowerCase() === 'damiendenne.nicolastual@outlook.fr') return '/admin';
  if (!profile.isStandalone || profile.plan) return '/admin';
  return params.get('demo') === 'true' ? '/admin/plan-selection?trial=1' : '/admin/plan-selection';
}

export function authLink(path, params, completeProfile = false) {
  const next = new URLSearchParams();
  if (completeProfile) next.set('completeProfile', '1');
  const redirect = localRedirect(params.get('redirect'));
  if (redirect) next.set('redirect', redirect);
  if (params.get('demo') === 'true') next.set('demo', 'true');
  return next.size ? path + '?' + next : path;
}

