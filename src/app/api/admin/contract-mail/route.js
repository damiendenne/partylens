import { requireUser, isAdminUser, unauthorized } from "@/lib/apiAuth";
import { rateLimit } from "@/lib/rateLimit";
import { verifyContractSmtp } from "@/lib/contractMail.mjs";

export async function POST(request) {
  const user = await requireUser(request);
  if (!isAdminUser(user)) return unauthorized();
  const limited = rateLimit(request, "admin-contract-mail", 2);
  if (limited) return limited;
  const status = await verifyContractSmtp();
  return Response.json({ status }, { headers: { "Cache-Control": "no-store" } });
}
