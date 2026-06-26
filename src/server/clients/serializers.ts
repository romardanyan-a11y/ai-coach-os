import type { BodyMeasurement, Client, ClientConstraint } from "@prisma/client";

export function serializeClient(client: Client) {
  return {
    id: client.id,
    fullName: client.fullName,
    birthDate: client.birthDate?.toISOString() ?? null,
    sex: client.sex,
    heightCm: client.heightCm === null ? null : Number(client.heightCm),
    currentWeightKg:
      client.currentWeightKg === null ? null : Number(client.currentWeightKg),
    experienceLevel: client.experienceLevel,
    primaryGoal: client.primaryGoal,
    notes: client.notes,
    status: client.status,
    createdAt: client.createdAt.toISOString(),
    updatedAt: client.updatedAt.toISOString(),
  };
}

export function serializeBodyMeasurement(measurement: BodyMeasurement) {
  return {
    id: measurement.id,
    clientId: measurement.clientId,
    measuredAt: measurement.measuredAt.toISOString(),
    weightKg:
      measurement.weightKg === null ? null : Number(measurement.weightKg),
    bodyFatPercent:
      measurement.bodyFatPercent === null
        ? null
        : Number(measurement.bodyFatPercent),
    waistCm: measurement.waistCm === null ? null : Number(measurement.waistCm),
    chestCm: measurement.chestCm === null ? null : Number(measurement.chestCm),
    hipCm: measurement.hipCm === null ? null : Number(measurement.hipCm),
    armCm: measurement.armCm === null ? null : Number(measurement.armCm),
    thighCm: measurement.thighCm === null ? null : Number(measurement.thighCm),
    notes: measurement.notes,
  };
}

export function serializeClientConstraint(constraint: ClientConstraint) {
  return {
    id: constraint.id,
    clientId: constraint.clientId,
    type: constraint.type,
    bodyPart: constraint.bodyPart,
    description: constraint.description,
    severity: constraint.severity,
    active: constraint.active,
    createdAt: constraint.createdAt.toISOString(),
  };
}
