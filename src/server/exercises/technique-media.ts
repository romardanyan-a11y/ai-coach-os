import type { Prisma } from "@prisma/client";

export function techniqueMediaVisibilityWhere(
  _tenantId?: string,
): Prisma.ExerciseTechniqueMediaWhereInput {
  void _tenantId;

  return {
    status: "published",
  };
}

export const techniqueMediaOrderBy = [
  { isPrimary: "desc" },
  { sortOrder: "asc" },
  { createdAt: "asc" },
] satisfies Prisma.ExerciseTechniqueMediaOrderByWithRelationInput[];
