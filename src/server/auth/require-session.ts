import { fail } from "@/server/api/responses";
import { getCurrentSession } from "./session";

export async function requireSession() {
  const session = await getCurrentSession();

  if (!session) {
    return {
      session: null,
      response: fail("UNAUTHORIZED", "Authentication required.", {
        status: 401,
      }),
    };
  }

  return {
    session,
    response: null,
  };
}
