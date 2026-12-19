import {
  grantDailyPersonalCreditsClient,
} from "@/core/credits/repositories/credits.repository.client";

export class CreditServiceClient {

  static async grantDailyCredits(
    workspaceId: string,
    userId: string,
  ) {
    // Los créditos diarios son personales (por usuario y día), no por workspace.
    // El parámetro workspaceId se mantiene en la firma para compatibilidad con
    // los consumidores existentes (DailyCreditsScheduler), pero la concesión
    // real se realiza sobre la cartera personal del usuario.
    return grantDailyPersonalCreditsClient(
      userId,
    );
  }

}
