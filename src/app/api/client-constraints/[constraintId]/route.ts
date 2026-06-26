import { fail, ok } from "@/server/api/responses";
import { requireSession } from "@/server/auth/require-session";
import { serializeClientConstraint } from "@/server/clients/serializers";
import { prisma } from "@/server/db";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{
    constraintId: string;
  }>;
};

export async function DELETE(_request: Request, context: RouteContext) {
  const auth = await requireSession();

  if (!auth.session) {
    return auth.response;
  }

  const { constraintId } = await context.params;
  const existingConstraint = await prisma.clientConstraint.findFirst({
    where: {
      id: constraintId,
      tenantId: auth.session.tenant.id,
      active: true,
    },
  });

  if (!existingConstraint) {
    return fail("NOT_FOUND", "Constraint not found.", { status: 404 });
  }

  const constraint = await prisma.clientConstraint.update({
    where: { id: existingConstraint.id },
    data: { active: false },
  });

  return ok({ constraint: serializeClientConstraint(constraint) });
}
