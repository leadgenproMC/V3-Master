import {
  assignFirst99Promotion,
  getPromotionGrants,
  getUserPromotion,
} from "@/promotions/repositories/first-99-promotion.repository";

export class First99PromotionService {

  static async getPromotion(
    userId: string
  ) {

    return getUserPromotion(
      userId
    );

  }


  static async assign(
    userId: string,
    workspaceId: string
  ) {

    return assignFirst99Promotion(
      userId,
      workspaceId
    );

  }


  static async getGrants(
    entitlementId: string
  ) {

    return getPromotionGrants(
      entitlementId
    );

  }

}

