import {
  promotionDefinitions,
} from "@/promotions/definitions";


export class PromotionService {

  static getByCode(
    code: string
  ) {

    return promotionDefinitions.find(
      (promotion) =>
        promotion.code === code
    ) ?? null;

  }


  static getActive() {

    return promotionDefinitions
      .filter(
        (promotion) =>
          promotion.active
      )
      .sort(
        (a, b) =>
          (b.priority ?? 0) -
          (a.priority ?? 0)
      );

  }

}
