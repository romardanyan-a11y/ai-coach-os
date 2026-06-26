import { describe, expect, it } from "vitest";
import { addExerciseTechniqueMediaSchema } from "./schemas";

describe("exercise schemas", () => {
  it("accepts a Telegram technique video link", () => {
    const result = addExerciseTechniqueMediaSchema.parse({
      source: "telegram_post",
      title: "Жим лежа: техника",
      telegramMessageUrl: "https://t.me/c/123456789/42",
      isPrimary: true,
    });

    expect(result.source).toBe("telegram_post");
    expect(result.isPrimary).toBe(true);
  });

  it("requires a video or Telegram URL", () => {
    expect(() =>
      addExerciseTechniqueMediaSchema.parse({ title: "Без ссылки" }),
    ).toThrow();
  });
});
