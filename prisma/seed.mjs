import "dotenv/config";
import { readFile } from "node:fs/promises";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";

const muscleGroups = [
  ["chest", "Грудь", "Chest"],
  ["back", "Спина", "Back"],
  ["lats", "Широчайшие", "Lats"],
  ["traps", "Трапеции", "Traps"],
  ["shoulders", "Плечи", "Shoulders"],
  ["front_delts", "Передняя дельта", "Front Delts"],
  ["side_delts", "Средняя дельта", "Side Delts"],
  ["rear_delts", "Задняя дельта", "Rear Delts"],
  ["biceps", "Бицепс", "Biceps"],
  ["triceps", "Трицепс", "Triceps"],
  ["forearms", "Предплечья", "Forearms"],
  ["quads", "Квадрицепс", "Quads"],
  ["hamstrings", "Бицепс бедра", "Hamstrings"],
  ["glutes", "Ягодицы", "Glutes"],
  ["calves", "Икры", "Calves"],
  ["abs", "Пресс", "Abs"],
  ["obliques", "Косые мышцы", "Obliques"],
  ["lower_back", "Поясница", "Lower Back"],
  ["adductors", "Приводящие", "Adductors"],
  ["abductors", "Отводящие", "Abductors"],
];

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL is required for prisma seed.");
}

const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

async function main() {
  const rawExercises = JSON.parse(
    await readFile(new URL("../exercises_seed_sample.json", import.meta.url), "utf8"),
  );
  const muscleGroupIds = new Map();

  for (const [slug, nameRu, nameEn] of muscleGroups) {
    const muscleGroup = await prisma.muscleGroup.upsert({
      where: { slug },
      update: { nameRu, nameEn },
      create: { slug, nameRu, nameEn },
    });
    muscleGroupIds.set(slug, muscleGroup.id);
  }

  for (const item of rawExercises) {
    const exercise = await prisma.exercise.upsert({
      where: { slug: item.slug },
      update: {
        nameRu: item.name_ru,
        nameEn: item.name_en,
        movementType: item.movement_type,
        movementPattern: item.movement_pattern,
        equipment: item.equipment,
        difficulty: item.difficulty,
        alternatives: item.alternatives ?? [],
        riskTags: item.risk_tags ?? [],
        isUnilateral: item.is_unilateral,
        isBodyweight: item.is_bodyweight,
      },
      create: {
        slug: item.slug,
        nameRu: item.name_ru,
        nameEn: item.name_en,
        movementType: item.movement_type,
        movementPattern: item.movement_pattern,
        equipment: item.equipment,
        difficulty: item.difficulty,
        alternatives: item.alternatives ?? [],
        riskTags: item.risk_tags ?? [],
        isUnilateral: item.is_unilateral,
        isBodyweight: item.is_bodyweight,
      },
    });

    await prisma.exerciseAlias.deleteMany({
      where: { exerciseId: exercise.id },
    });
    await prisma.exerciseAlias.createMany({
      data: item.aliases.map((alias) => ({
        exerciseId: exercise.id,
        alias,
        language: /[а-яё]/i.test(alias) ? "ru" : "en",
      })),
      skipDuplicates: true,
    });

    await prisma.exerciseMuscle.deleteMany({
      where: { exerciseId: exercise.id },
    });
    await prisma.exerciseMuscle.createMany({
      data: item.muscles.map((muscle) => {
        const muscleGroupId = muscleGroupIds.get(muscle.slug);

        if (!muscleGroupId) {
          throw new Error(`Unknown muscle group slug: ${muscle.slug}`);
        }

        return {
          exerciseId: exercise.id,
          muscleGroupId,
          involvement: muscle.involvement,
          contribution: muscle.contribution,
        };
      }),
    });

    if (Array.isArray(item.technique_media)) {
      await prisma.exerciseTechniqueMedia.deleteMany({
        where: { exerciseId: exercise.id },
      });
      await prisma.exerciseTechniqueMedia.createMany({
        data: item.technique_media.map((media, index) => ({
          exerciseId: exercise.id,
          source: media.source ?? "external_video",
          status: media.status ?? "published",
          title: media.title ?? null,
          description: media.description ?? null,
          externalUrl: media.external_url ?? null,
          telegramChatId: media.telegram_chat_id ?? null,
          telegramMessageId: media.telegram_message_id ?? null,
          telegramMessageUrl: media.telegram_message_url ?? null,
          telegramFileId: media.telegram_file_id ?? null,
          telegramUniqueFileId: media.telegram_unique_file_id ?? null,
          storageProvider: media.storage_provider ?? null,
          storageKey: media.storage_key ?? null,
          mimeType: media.mime_type ?? null,
          durationSeconds: media.duration_seconds ?? null,
          isPrimary: Boolean(media.is_primary ?? index === 0),
          sortOrder: media.sort_order ?? index,
        })),
      });
    }
  }

  console.log(`Seeded ${muscleGroups.length} muscle groups and ${rawExercises.length} exercises.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
