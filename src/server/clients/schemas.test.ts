import { describe, expect, it } from "vitest";
import {
  createClientSchema,
  listClientsQuerySchema,
  updateClientSchema,
} from "./schemas";

describe("client schemas", () => {
  it("accepts a minimal client payload", () => {
    const result = createClientSchema.parse({
      fullName: "Иван Петров",
    });

    expect(result.fullName).toBe("Иван Петров");
  });

  it("coerces numeric client fields", () => {
    const result = createClientSchema.parse({
      fullName: "Анна Смирнова",
      heightCm: "172",
      currentWeightKg: "64.5",
    });

    expect(result.heightCm).toBe(172);
    expect(result.currentWeightKg).toBe(64.5);
  });

  it("rejects empty client names", () => {
    expect(() => createClientSchema.parse({ fullName: "   " })).toThrow();
  });

  it("defaults list query parameters", () => {
    const result = listClientsQuerySchema.parse({});

    expect(result.status).toBe("active");
    expect(result.limit).toBe(50);
    expect(result.search).toBe("");
  });

  it("allows status updates", () => {
    expect(updateClientSchema.parse({ status: "archived" }).status).toBe(
      "archived",
    );
  });
});
