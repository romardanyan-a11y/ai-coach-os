import { getCurrentSession } from "@/server/auth/session";
import {
  serializeBodyMeasurement,
  serializeClient,
  serializeClientConstraint,
} from "@/server/clients/serializers";
import { prisma } from "@/server/db";
import { workoutWithItemsInclude } from "@/server/workouts/includes";
import { serializeWorkout } from "@/server/workouts/serializers";
import { DashboardShell } from "./dashboard-shell";

export const dynamic = "force-dynamic";

async function getDashboardData() {
  const session = await getCurrentSession().catch((error) => {
    console.error(error);
    return null;
  });

  if (!session) {
    return {
      session: null,
      clients: [],
      workoutHistory: [],
      bodyMeasurements: [],
      clientConstraints: [],
      error: null,
    };
  }

  try {
    const clients = await prisma.client.findMany({
      where: {
        tenantId: session.tenant.id,
        status: "active",
      },
      orderBy: [{ updatedAt: "desc" }, { createdAt: "desc" }],
      take: 8,
    });
    const firstClient = clients[0];
    const workoutHistory = firstClient
      ? await prisma.workout.findMany({
          where: {
            tenantId: session.tenant.id,
            clientId: firstClient.id,
          },
          include: workoutWithItemsInclude(session.tenant.id),
          orderBy: [{ createdAt: "desc" }],
          take: 20,
        })
      : [];
    const bodyMeasurements = firstClient
      ? await prisma.bodyMeasurement.findMany({
          where: {
            tenantId: session.tenant.id,
            clientId: firstClient.id,
          },
          orderBy: [{ measuredAt: "desc" }, { id: "desc" }],
          take: 12,
        })
      : [];
    const clientConstraints = firstClient
      ? await prisma.clientConstraint.findMany({
          where: {
            tenantId: session.tenant.id,
            clientId: firstClient.id,
            active: true,
          },
          orderBy: [{ createdAt: "desc" }],
          take: 20,
        })
      : [];

    return {
      session,
      clients,
      workoutHistory,
      bodyMeasurements,
      clientConstraints,
      error: null,
    };
  } catch (error) {
    console.error(error);
    return {
      session,
      clients: [],
      workoutHistory: [],
      bodyMeasurements: [],
      clientConstraints: [],
      error: "Не удалось загрузить клиентов.",
    };
  }
}

export default async function Home() {
  const {
    session,
    clients,
    workoutHistory,
    bodyMeasurements,
    clientConstraints,
    error,
  } = await getDashboardData();
  return (
    <DashboardShell
      initialClients={clients.map(serializeClient)}
      initialWorkoutHistory={workoutHistory.map(serializeWorkout)}
      initialBodyMeasurements={bodyMeasurements.map(serializeBodyMeasurement)}
      initialClientConstraints={clientConstraints.map(serializeClientConstraint)}
      initialSession={
        session
          ? {
              user: {
                id: session.user.id,
                email: session.user.email,
                displayName: session.user.displayName,
              },
              tenant: {
                id: session.tenant.id,
                name: session.tenant.name,
              },
              role: session.role,
            }
          : null
      }
      loadError={error}
    />
  );
}
