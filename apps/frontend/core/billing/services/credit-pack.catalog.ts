/**
 * Catálogo de packs de créditos disponibles para compra única (one-time).
 *
 * Cada crédito equivale a un lead cualificado entregado.
 * Los packs no activan suscripción: son compras únicas de créditos.
 */

export interface CreditPack {
  id: string;
  name: string;
  credits: number;
  price: number;
  currency: string;
  description: string;
  available: boolean;
}

export const CREDIT_PACKS: Record<string, CreditPack> = {
  "pack-50": {
    id: "pack-50",
    name: "Starter Credits",
    credits: 50,
    price: 49.99,
    currency: "EUR",
    description: "50 créditos de LeadGenPro para generación de leads cualificados",
    available: true,
  },
  "pack-100": {
    id: "pack-100",
    name: "Business Credits",
    credits: 100,
    price: 89.99,
    currency: "EUR",
    description: "100 créditos de LeadGenPro para generación de leads cualificados",
    available: true,
  },
  "pack-250": {
    id: "pack-250",
    name: "Enterprise Credits",
    credits: 250,
    price: 199.99,
    currency: "EUR",
    description: "250 créditos de LeadGenPro para generación de leads cualificados",
    available: true,
  },
};
