import { fail, ok } from "@/server/api/responses";
import { serializeTenant, serializeUser } from "@/server/auth/serializers";
import { getCurrentSession } from "@/server/auth/session";

export async function GET() {
  const session = await getCurrentSession();

  if (!session) {
    return fail("UNAUTHORIZED", "Authentication required.", { status: 401 });
  }

  return ok({
    user: serializeUser(session.user),
    tenant: serializeTenant(session.tenant),
    role: session.role,
  });
}
