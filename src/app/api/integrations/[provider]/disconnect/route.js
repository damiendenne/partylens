import { requireUser, unauthorized } from '@/lib/apiAuth';
import { integrationRef } from '@/lib/oauthIntegrations';

export async function POST(request, { params }) {
  const user = await requireUser(request);
  if (!user) return unauthorized();
  const { provider } = await params;
  await integrationRef(user.uid, provider).delete();
  return Response.json({ ok: true });
}
