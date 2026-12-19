import type {
  PromotionDefinition,
} from "@/promotions/types/promotion.types";


export const first99Promotion: PromotionDefinition = {

  code:
    "FIRST_99_2026",

  type:
    "credits",


  eyebrow:
    "Regalo de bienvenida",

  title:
    "Has recibido un regalo de lanzamiento",

  description:
    "Estás entre los primeros 99 usuarios de LeadGenPro. Recibirás créditos adicionales cada mes durante la duración de la promoción.",

  primaryLabel:
    "Continuar",


  active:
    true,


  priority:
    100,

  dismissible:
    true,

  metadata:
    {
      initialCredits: 70,
      monthlyCredits: 70,
      durationMonths: 6,
    },

};

