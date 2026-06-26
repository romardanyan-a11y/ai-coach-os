import { ok } from "@/server/api/responses";
import { clearSessionCookie } from "@/server/auth/session";

export async function POST() {
  await clearSessionCookie();
  return ok({ success: true });
}
