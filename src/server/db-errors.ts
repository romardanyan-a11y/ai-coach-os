import { Prisma } from "@prisma/client";

export function databaseUnavailableMessage(error: unknown) {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2021") {
      return "Таблицы базы данных не созданы. Запустите npm run db:setup.";
    }

    if (error.code === "P1001") {
      return "База данных недоступна. Проверьте PostgreSQL и DATABASE_URL.";
    }
  }

  if (error instanceof AggregateError) {
    return "Не удалось подключиться к базе данных. Проверьте PostgreSQL и DATABASE_URL.";
  }

  return null;
}
