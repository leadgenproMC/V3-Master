"use client";

import { useEffect, useRef, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import Link from "next/link";

import {
  Elements,
  CardNumberElement,
  CardExpiryElement,
  CardCvcElement,
  useStripe,
  useElements,
} from "@stripe/react-stripe-js";
import { loadStripe, type Stripe } from "@stripe/stripe-js";

import {
  getDictionary,
} from "@/core/i18n/get-dictionary";

import type { Locale } from "@/core/i18n/config";
import { CREDIT_PACKS } from "@/core/billing/services/credit-pack.catalog";

type PricingPlan = "free" | "pro" | "premium";
type PricingInterval = "month" | "quarter" | "year";
type PaymentMethod = "card";

const stripePromise = loadStripe(
  process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? ""
);

interface CheckoutDictionary {
  checkout?: {
    title?: string;
    subtitle?: string;
    orderSummary?: string;
    plan?: string;
    interval?: string;
    price?: string;
    total?: string;
    credits?: string;
    paymentMethod?: string;
    cardMethod?: string;
    acceptTerms?: string;
    acceptTermsText?: string;
    confirming?: string;
    confirmOrder?: string;
    packButton?: string;
  };
  pricing?: {
    title?: string;
    intervalMonthly?: string;
    intervalQuarterly?: string;
    intervalAnnual?: string;
    plans?: Partial<Record<PricingPlan, { name?: string }>>;
  };
  shipping?: {
    title?: string;
    shippingAddress?: string;
    billingAddress?: string;
    streetAddress?: string;
    apartment?: string;
    city?: string;
    stateProvince?: string;
    postalCode?: string;
    country?: string;
    phone?: string;
    shippingInfo?: string;
    freeShipping?: string;
    shippingDays?: string;
    moneyBackGuarantee?: string;
    days?: string;
    shippingProtection?: string;
    shippingProtectionDesc?: string;
    shippingProtectionPrice?: string;
  };
  billing?: {
    title?: string;
    name?: string;
    namePlaceholder?: string;
    email?: string;
    emailPlaceholder?: string;
    paymentSecure?: string;
  };
}

const INTERVAL_OPTIONS: PricingInterval[] = ["month", "quarter", "year"];

export default function CheckoutPageClient({ workspaceId }: { workspaceId?: string }) {
  const params = useParams();
  const searchParams = useSearchParams();

  const locale =
    typeof params.locale === "string"
      ? params.locale
      : "es";

  const [dictionary, setDictionary] = useState<CheckoutDictionary | null>(null);

  const [queryPlan, setQueryPlan] = useState<PricingPlan | "">("");
  const [queryInterval, setQueryInterval] =
    useState<PricingInterval>("month");
  const [queryCreditPackId, setQueryCreditPackId] = useState("");
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<PaymentMethod>("card");

  const elementsRef = useRef<ReturnType<typeof useElements> | null>(null);
  const pollingRef = useRef(false);

  const [loading, setLoading] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [billingDetails, setBillingDetails] = useState({
    name: "",
    email: "",
    streetAddress: "",
    apartment: "",
    city: "",
    stateProvince: "",
    postalCode: "",
    country: "ES",
    phone: "",
  });
  const [paymentMethodId, setPaymentMethodId] = useState<string | null>(null);
  const [operationId, setOperationId] = useState<string | null>(null);
  const [operationStatus, setOperationStatus] = useState<
    "prepared" | "pending" | "confirmed" | "failed" | null
  >(null);
  const [cardError, setCardError] = useState<string | null>(null);
  const cardCompleteRef = useRef({ number: false, expiry: false, cvc: false });
  const [stripeInstance, setStripeInstance] = useState<Stripe | null>(null);
  const [checkoutStatus, setCheckoutStatus] = useState<
    "idle" | "processing" | "pending-confirmation" | "confirmed" | "error" | null
  >(null);

/**
 * Genera la clave única de sessionStorage para una operación de checkout.
 * Incluye workspaceId para aislamiento entre workspaces,
 * tipo de producto, identificador del producto y periodicidad (suscripciones).
 */
function getCheckoutStorageKey(
  workspaceId: string,
  productType: "creditPack" | "subscription",
  productId: string,
  interval?: PricingInterval,
): string {
  return `checkout_operation_${workspaceId}_${productType}_${productId}${interval ? `_${interval}` : ""}`;
}

/**
 * Genera un identificador de operación UUID v4 puro para el intento
 * de checkout actual. Se conserva durante reintentos de la misma operación
 * y se renueva cuando el usuario inicia una compra nueva.
 */
function generateOperationId(): string {
  return crypto.randomUUID();
}

  // Generar operationId al montar si no hay uno pendiente en sessionStorage
  // para la misma selección de producto, periodicidad y workspace.
  // workspaceId proviene del contexto de autenticación, pasando como prop
  // desde la página checkout. El aislamiento entre workspaces se garantiza
  // usando workspaceId (y periodicidad) en la clave de almacenamiento.
  useEffect(() => {
    if (!workspaceId) {
      // Sin workspace autenticado no se puede iniciar una operación de checkout
      setOperationStatus(null);
      setOperationId(null);
      return;
    }

    const productType = queryCreditPackId ? "creditPack" : "subscription";
    const productId = queryCreditPackId || queryPlan || "";
    const interval = queryCreditPackId ? undefined : queryInterval;
    const storageKey = getCheckoutStorageKey(workspaceId, productType, productId, interval);

    try {
      const stored = sessionStorage.getItem(storageKey);
      if (stored) {
        const parsed = JSON.parse(stored);
        // Restaurar operación pendiente existente para el mismo producto,
        // periodicidad y workspace. No generar operationId nuevo.
        if (
          parsed &&
          parsed.operationId &&
          (parsed.status === "pending" || parsed.status === "prepared")
        ) {
          setOperationId(parsed.operationId);
          setOperationStatus(parsed.status === "prepared" ? "prepared" : "pending");

          // Reactivar automáticamente la consulta de estado cuando se
          // restaura una operación pendiente (recuperación tras recarga).
          // No generar un segundo PaymentIntent ni suscripción.
          if (
            parsed.status === "pending" &&
            !pollingRef.current &&
            (parsed.paymentIntentId || parsed.subscriptionId)
          ) {
            pollingRef.current = true;
            pollCheckoutStatus(
              parsed.paymentIntentId,
              parsed.subscriptionId,
              parsed.operationId
            ).finally(() => {
              pollingRef.current = false;
            });
          }

          return;
        }
      }
    } catch {
      // Ignore storage errors
    }

    // Generar nuevo operationId (estado prepared - sin operación Stripe aún)
    const newOpId = generateOperationId();
    setOperationId(newOpId);
    setOperationStatus("prepared");

    try {
      sessionStorage.setItem(
        storageKey,
        JSON.stringify({
          operationId: newOpId,
          workspaceId,
          productType,
          productId,
          interval,
          paymentIntentId: null,
          subscriptionId: null,
          status: "prepared",
        } as Record<string, unknown>),
      );
    } catch {
      // Ignore storage errors
    }
  }, [queryPlan, queryCreditPackId, queryInterval, locale, workspaceId]);

  useEffect(() => {
    let mounted = true;

    (async () => {
      try {
        if (!mounted) return;

        const dict = await getDictionary(locale as Locale);
        if (mounted) {
          setDictionary(dict);
        }

        const plan = searchParams.get("plan") as PricingPlan | undefined;
        if (plan && (plan === "free" || plan === "pro" || plan === "premium")) {
          setQueryPlan(plan);
        }

        setQueryCreditPackId(searchParams.get("creditPackId") ?? "");

        const interval = searchParams.get("interval") as PricingInterval | undefined;
        if (interval && INTERVAL_OPTIONS.includes(interval as PricingInterval)) {
          setQueryInterval(interval);
        }

        if (stripePromise) {
          stripePromise.then((stripe) => {
            setStripeInstance(stripe);
          });
        }
      } catch {
        // Ignore errors during initial load
      }
    })();

    return () => {
      mounted = false;
    };
  }, [locale, searchParams]);

  const t = dictionary?.checkout ?? {};
  const pricing = dictionary?.pricing ?? {};
  const shipping = dictionary?.shipping ?? {};
  const billing = dictionary?.billing ?? {};

  const planDisplayNames: Record<PricingPlan, string> = {
    free: pricing?.plans?.free?.name ?? "Free",
    pro: pricing?.plans?.pro?.name ?? "LeadGenPro Plus",
    premium: pricing?.plans?.premium?.name ?? "LeadGenPro Elite",
  };

  const intervalLabels: Record<PricingInterval, string> = {
    month: pricing?.intervalMonthly ?? "Mensual",
    quarter: pricing?.intervalQuarterly ?? "Trimestral",
    year: pricing?.intervalAnnual ?? "Anual",
  };

  const ElementsCardForm = () => {
    const stripe = useStripe();
    const elements = useElements();

    useEffect(() => {
      elementsRef.current = elements;
    }, [elements]);

    if (!stripe || !elements) {
      return null;
    }

    const handleCardNumberChange = (event: any) => {
      if (event.error) {
        setCardError(event.error.message);
      } else {
        setCardError(null);
      }
      cardCompleteRef.current.number = event.complete;
    };

    const handleCardExpiryChange = (event: any) => {
      if (event.error) {
        setCardError(event.error.message);
      } else {
        setCardError(null);
      }
      cardCompleteRef.current.expiry = event.complete;
    };

    const handleCardCvcChange = (event: any) => {
      if (event.error) {
        setCardError(event.error.message);
      } else {
        setCardError(null);
      }
      cardCompleteRef.current.cvc = event.complete;
    };

    return (
      <div className="mt-6 sm:col-span-2">
        <div className="space-y-4">
          <div className="space-y-2">
            <label className="block text-xs font-medium text-zinc-400">
              Número de tarjeta
            </label>
        <CardNumberElement
          options={{
            style: {
              base: {
                color: "#ffffff",
                fontFamily: '"Inter", system-ui, sans-serif',
                fontSmoothing: "antialiased",
                fontSize: "16px",
                "::placeholder": {
                  color: "#71767b",
                },
              },
              invalid: {
                color: "#ff4d4d",
                iconColor: "#ff4d4d",
              },
            },
          }}
          className="
            w-full
            rounded-md
            border
            border-white/10
            bg-white/[0.02]
            px-3
            py-2
            text-sm
            text-zinc-100
            focus:border-[#6000FC]
            focus:ring-1
            focus:ring-[#6000FC]
            transition
          "
          onChange={handleCardNumberChange}
        />

          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <label className="block text-xs font-medium text-zinc-400">
                Fecha de caducidad
              </label>
        <CardExpiryElement
          options={{
            style: {
              base: {
                color: "#ffffff",
                fontFamily: '"Inter", system-ui, sans-serif',
                fontSmoothing: "antialiased",
                fontSize: "16px",
                "::placeholder": {
                  color: "#71767b",
                },
              },
              invalid: {
                color: "#ff4d4d",
                iconColor: "#ff4d4d",
              },
            },
          }}
          className="
            w-full
            rounded-md
            border
            border-white/10
            bg-white/[0.02]
            px-3
            py-2
            text-sm
            text-zinc-100
            focus:border-[#6000FC]
            focus:ring-1
            focus:ring-[#6000FC]
            transition
          "
          onChange={handleCardExpiryChange}
        />

            </div>
            <div className="space-y-2">
              <label className="block text-xs font-medium text-zinc-400">
                CVV
              </label>
        <CardCvcElement
          options={{
            style: {
              base: {
                color: "#ffffff",
                fontFamily: '"Inter", system-ui, sans-serif',
                fontSmoothing: "antialiased",
                fontSize: "16px",
                "::placeholder": {
                  color: "#71767b",
                },
              },
              invalid: {
                color: "#ff4d4d",
                iconColor: "#ff4d4d",
              },
            },
          }}
          className="
            w-full
            rounded-md
            border
            border-white/10
            bg-white/[0.02]
            px-3
            py-2
            text-sm
            text-zinc-100
            focus:border-[#6000FC]
            focus:ring-1
            focus:ring-[#6000FC]
            transition
          "
          onChange={handleCardCvcChange}
        />
            </div>
          </div>
        </div>
        {cardError && (
          <p className="mt-2 text-xs text-red-400">{cardError}</p>
        )}
        <p className="mt-2 text-xs text-zinc-500">
          Los datos de la tarjeta se procesan directamente por Stripe. LeadGenPro no almacena ni ve el número de tarjeta ni el CVV.
        </p>
      </div>
    );
  };

  const CardFormWrapper = () => {
    if (!stripeInstance) {
      return (
        <div className="mt-6 sm:col-span-2">
          <p className="text-sm text-zinc-400">
            Inicializando elementos de pago...
          </p>
        </div>
      );
    }

    return (
      <Elements stripe={stripeInstance}>
        <ElementsCardForm />
      </Elements>
    );
  };

  const planPrices: Record<PricingPlan, Record<PricingInterval, string>> = {
    free: {
      month: "Gratis",
      quarter: "Gratis",
      year: "Gratis",
    },
    pro: {
      month: "329,73 €",
      quarter: "989,19 €",
      year: "3.956,76 €",
    },
    premium: {
      month: "449,97 €",
      quarter: "1.349,91 €",
      year: "5.399,64 €",
    },
  };

  const selectedCreditPack = queryCreditPackId
    ? CREDIT_PACKS[queryCreditPackId]
    : undefined;

  const selectedPrice =
    selectedCreditPack
      ? new Intl.NumberFormat(locale, {
          style: "currency",
          currency: selectedCreditPack.currency,
        }).format(selectedCreditPack.price)
      : planPrices[queryPlan as PricingPlan]?.[queryInterval] ?? "";

  const isPriceValid =
    queryCreditPackId
      ? Boolean(selectedCreditPack?.available)
      : queryPlan !== "free" &&
        selectedPrice !== "" &&
        selectedPrice !== "Consultar";

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setCardError(null);
    setCheckoutStatus("idle");

    // Validar que workspaceId y operationId existan antes de iniciar el checkout.
    // No confiar en workspaceId enviado por el navegador: el servidor lo resuelve
    // desde el contexto autenticado, pero aquí se valida que haya un workspace
    // asociado a la sesión para evitar claves de almacenamiento inválidas.
    if (!workspaceId) {
      setError("No hay un workspace autenticado para completar la compra.");
      return;
    }
    if (!operationId) {
      setError("No se pudo inicializar la operación de pago. Recarga la página.");
      return;
    }

    if (!accepted) {
      setError(
        t?.acceptTerms ??
        "Debes aceptar los términos y condiciones para continuar."
      );
      return;
    }

    if (!isPriceValid) {
      setError("El precio no está disponible para esta selección.");
      return;
    }

    const stripe = await stripePromise;
    if (!stripe) {
      setError("No se pudo inicializar el proveedor de pagos.");
      return;
    }

    // Validar que los tres elementos de tarjeta estén completos
    if (
      !cardCompleteRef.current.number ||
      !cardCompleteRef.current.expiry ||
      !cardCompleteRef.current.cvc
    ) {
      setCardError("Por favor, completa todos los campos de la tarjeta.");
      return;
    }

    const cardNumberElement = elementsRef.current?.getElement("cardNumber");
    if (!cardNumberElement) {
      setCardError("No se pudo inicializar el elemento de número de tarjeta.");
      return;
    }

    // Crear PaymentMethod a través de Stripe.js (los datos de tarjeta
    // se envían directamente a Stripe, nunca a LeadGenPro)
    const { paymentMethod, error: stripeError } =
      await stripe.createPaymentMethod({
        type: "card",
        card: cardNumberElement,
        billing_details: {
          name: billingDetails.name || undefined,
          email: billingDetails.email || undefined,
          phone: billingDetails.phone || undefined,
          address: {
            line1: billingDetails.streetAddress || undefined,
            line2: billingDetails.apartment || undefined,
            city: billingDetails.city || undefined,
            state: billingDetails.stateProvince || undefined,
            postal_code: billingDetails.postalCode || undefined,
            country: billingDetails.country || "ES",
          },
        },
      });

    if (stripeError || !paymentMethod) {
      setCardError(
        stripeError?.message ??
        "No se pudo crear el método de pago. Verifica los datos de la tarjeta."
      );
      return;
    }

    setPaymentMethodId(paymentMethod.id);
    setCheckoutStatus("processing");
    setLoading(true);

    // Marcar como pending antes de enviar al servidor
    setOperationStatus("pending");
    const productType = queryCreditPackId ? "creditPack" : "subscription";
    const productId = queryCreditPackId || queryPlan || "";
    const interval = queryCreditPackId ? undefined : queryInterval;
    const storageKey = getCheckoutStorageKey(
      workspaceId,
      productType,
      productId,
      interval,
    );
    try {
      sessionStorage.setItem(
        storageKey,
        JSON.stringify({
          operationId,
          workspaceId,
          productType,
          productId,
          interval,
          paymentIntentId: null,
          subscriptionId: null,
          status: "pending",
        } as Record<string, unknown>),
      );
    } catch {
      // Ignore storage errors
    }

    try {
      const body: Record<string, unknown> = queryCreditPackId
        ? {
            creditPackId: queryCreditPackId,
            paymentMethodId: paymentMethod.id,
            paymentMethod: selectedPaymentMethod,
            operationId,
            billingDetails: {
              name: billingDetails.name,
              email: billingDetails.email,
              streetAddress: billingDetails.streetAddress,
              apartment: billingDetails.apartment,
              city: billingDetails.city,
              stateProvince: billingDetails.stateProvince,
              postalCode: billingDetails.postalCode,
              country: billingDetails.country,
              phone: billingDetails.phone,
            },
          }
        : {
            plan: queryPlan,
            interval: queryInterval,
            paymentMethodId: paymentMethod.id,
            payment_method_types: [selectedPaymentMethod],
            paymentMethod: selectedPaymentMethod,
            operationId,
            billingDetails: {
              name: billingDetails.name,
              email: billingDetails.email,
              streetAddress: billingDetails.streetAddress,
              apartment: billingDetails.apartment,
              city: billingDetails.city,
              stateProvince: billingDetails.stateProvince,
              postalCode: billingDetails.postalCode,
              country: billingDetails.country,
              phone: billingDetails.phone,
            },
          };

      const response =
        await fetch(
          "/api/billing/checkout",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify(body),
          }
        );

      const data =
        await response.json();

      if (!response.ok) {
        throw new Error(
          data?.error ??
          "No se pudo procesar el pedido"
        );
      }

      if (data?.url) {
        // Checkout Session redirect (ej. Bizum) - Stripe maneja el pago
        window.location.href = data.url;
        return;
      }

      if (data?.requiresAction && data?.clientSecret) {
        // SCA/3DS requerido: confirmar autenticación con Stripe.js
        setLoading(false);
        setPaymentMethodId(null);

        try {
          const confirmResult = await stripe.confirmCardPayment(
            data.clientSecret
          );

          if (confirmResult.error) {
            // Error en la autenticación (tarjeta rechazada, canceló el usuario, etc.)
            setError(
              confirmResult.error.message ||
                "Error al autenticar el pago. Inténtalo de nuevo."
            );
            setCheckoutStatus("error");
            return;
          }

            if (confirmResult.paymentIntent?.status === "succeeded") {
            // Pago confirmado por Stripe, pero esperar confirmación del servidor
            // antes de mostrar éxito (la concesión de créditos/activación se
            // hace vía webhook)
            setCheckoutStatus("pending-confirmation");

            // Persistir identificadores Stripe inmediatamente después de
            // recibirlos del backend, ANTES de iniciar el polling SCA/3DS.
            // Esto garantiza que la operación sea recuperable tras recarga
            // incluso si el polling aún no se ha completado.
            try {
              const storageKey = getCheckoutStorageKey(
                workspaceId,
                queryCreditPackId ? "creditPack" : "subscription",
                queryCreditPackId || queryPlan || "",
                queryCreditPackId ? undefined : queryInterval,
              );
              const stored = sessionStorage.getItem(storageKey);
              if (stored) {
                const parsed = JSON.parse(stored);
                if (parsed.operationId === operationId) {
                  parsed.paymentIntentId = data.paymentIntentId ?? null;
                  parsed.subscriptionId = data.subscriptionId ?? null;
                  parsed.status = "pending";
                  sessionStorage.setItem(
                    storageKey,
                    JSON.stringify(parsed),
                  );
                }
              }
            } catch {
              // Ignore storage errors
            }

            await pollCheckoutStatus(
              data.paymentIntentId,
              data.subscriptionId,
              operationId,
            );
            return;
          }

          // Estado intermedio inesperado después de confirmCardPayment
          setError(
            "El pago no se pudo confirmar. Inténtalo de nuevo."
          );
          setCheckoutStatus("error");
        } catch (confirmErr) {
          setError(
            confirmErr instanceof Error
              ? confirmErr.message
              : "Error inesperado al confirmar el pago."
          );
          setCheckoutStatus("error");
        }
        return;
      }

      if (data?.success) {
        // Pago confirmado directamente por el servidor, pero esperar
        // confirmación de concesión de créditos/activación vía webhook
        setCheckoutStatus("pending-confirmation");

        // Persistir identificadores Stripe para recuperación tras recarga
        try {
          const stored = sessionStorage.getItem(
            getCheckoutStorageKey(
              workspaceId,
              queryCreditPackId ? "creditPack" : "subscription",
              queryCreditPackId || queryPlan || "",
              queryCreditPackId ? undefined : queryInterval,
            )
          );
          if (stored) {
            const parsed = JSON.parse(stored);
            if (parsed.operationId === operationId) {
              parsed.paymentIntentId = data.paymentIntentId ?? null;
              parsed.subscriptionId = data.subscriptionId ?? null;
              parsed.status = "pending";
              sessionStorage.setItem(
                getCheckoutStorageKey(
                  workspaceId,
                  queryCreditPackId ? "creditPack" : "subscription",
                  queryCreditPackId || queryPlan || "",
                  queryCreditPackId ? undefined : queryInterval,
                ),
                JSON.stringify(parsed),
              );
            }
          }
        } catch {
          // Ignore storage errors
        }

        await pollCheckoutStatus(
          data.paymentIntentId,
          data.subscriptionId,
          operationId,
        );
        return;
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Error inesperado al procesar el pedido."
      );
      setCheckoutStatus("error");
    } finally {
      setLoading(false);
      setPaymentMethodId(null);
    }
  }

  /**
   * Poll el endpoint de estado de checkout hasta que el servidor confirme
   * la concesión de créditos o la activación de la suscripción.
   * Permite consultar mediante paymentIntentId, subscriptionId y operationId.
   * El servidor resuelve el workspace desde el contexto de sesión autenticada.
   * Un timeout de polling no es un fallo de pago: la operación se mantiene
   * pending y los datos de recuperación se conservan en sessionStorage.
   */
  async function pollCheckoutStatus(
    paymentIntentId?: string,
    subscriptionId?: string,
    operationId?: string
  ) {
    // Evitar polling concurrente para la misma operación
    if (pollingRef.current) {
      return;
    }
    pollingRef.current = true;

    try {
      const maxAttempts = 30; // ~30 segundos
      const intervalMs = 1000;

      for (let attempt = 0; attempt < maxAttempts; attempt++) {
        await new Promise((resolve) => setTimeout(resolve, intervalMs));

      try {
        const url = new URL(
          `/api/billing/checkout-status`,
          window.location.origin
        );
        if (paymentIntentId) {
          url.searchParams.set("paymentIntentId", paymentIntentId);
        }
        if (subscriptionId) {
          url.searchParams.set("subscriptionId", subscriptionId);
        }
        if (operationId) {
          url.searchParams.set("operationId", operationId);
        }

        const statusResponse = await fetch(url.toString(), {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
          },
        });

        // Un 404 temporal no es prueba de que el pago no existe:
        // Stripe puede estar todavía procesando el evento. Seguir en pending.
        if (statusResponse.status === 404) {
          continue;
        }

        if (!statusResponse.ok) {
          // Error de servidor: seguir intentando hasta agotar los intentos
          continue;
        }

        const statusData = await statusResponse.json();

        if (statusData.status === "confirmed") {
          setCheckoutStatus("confirmed");
          setOperationStatus("confirmed");

          // Limpiar sessionStorage al confirmar definitivamente
          if (workspaceId) {
            const productType = queryCreditPackId ? "creditPack" : "subscription";
            const productId = queryCreditPackId || queryPlan || "";
            const interval = queryCreditPackId ? undefined : queryInterval;
            const storageKey = getCheckoutStorageKey(
              workspaceId,
              productType,
              productId,
              interval,
            );
            try {
              sessionStorage.removeItem(storageKey);
            } catch {
              // Ignore storage errors
            }
          }

          // Pequeña pausa para que el usuario vea el estado confirmado
          await new Promise((resolve) => setTimeout(resolve, 800));
          window.location.href = `/${locale}/billing/success`;
          return;
        }

        if (statusData.status === "failed") {
          // Fallo verificado por el servidor: mostrar error definitivo,
          // conservar sessionStorage para posible recuperación/reintento.
          setCheckoutStatus("error");
          setOperationStatus("failed");
          setError("El pago no se pudo completar. Inténtalo de nuevo.");
          return;
        }

        // Sigue en pending: continuar polling
      } catch {
        // Error de red en el polling: continuar intentando
      }
    }

    // Timeout de polling: mantener estado pending, no marcar como fallo definitivo.
    // NO limpiar sessionStorage: la operación sigue pendiente en el servidor.
    setError(
      "El pago se está procesando. Verifica tu estado en la página de éxito."
    );
    setCheckoutStatus("pending-confirmation");
    } finally {
      pollingRef.current = false;
    }
  }

  const isIntervalSelected = (interval: PricingInterval) =>
    queryInterval === interval;

  const selectInterval = (interval: PricingInterval) => {
    setQueryInterval(interval);
    setError(null);
  };

  if (
    (!queryPlan && !queryCreditPackId) ||
    (queryCreditPackId && !CREDIT_PACKS[queryCreditPackId])
  ) {
    return (
      <div className="min-h-screen bg-[#09090b] text-zinc-100 antialiased flex flex-col">
        <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-6 py-16">
          <h1 className="text-2xl font-semibold text-white">
            {t?.title ?? "Finalizar compra"}
          </h1>
          <p className="mt-2 text-sm text-zinc-400">
            No hay una compra válida seleccionada. Elige una opción para continuar.
          </p>
          <Link
            href={`/${locale}/precios`}
            className="mt-5 w-fit text-sm font-medium text-[#6000FC] hover:underline"
          >
            {pricing?.title ?? "Volver a precios"}
          </Link>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100 antialiased flex flex-col">
      <main className="flex-1 px-4 py-8 sm:px-6 lg:py-12">
          <div className="mx-auto grid max-w-6xl grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(19rem,0.8fr)]">
          <div className="mb-2 lg:col-span-2">
            <Link
              href={`/${locale}/precios`}
              className="inline-flex items-center gap-2 text-[#6000FC] text-sm font-medium hover:text-[#6000FC]/80"
            >
              <span>←</span>
              {pricing?.title ?? "Volver a precios"}
            </Link>
            <h1 className="mt-4 text-3xl font-semibold tracking-tight text-white">
              {t?.title ?? "Finalizar compra"}
            </h1>
            <p className="mt-2 text-sm text-zinc-400">
              {t?.subtitle ?? "Revisa tu pedido antes de confirmar el pago."}
            </p>
          </div>

          <section className="order-2 rounded-xl border border-white/10 bg-white/[0.03] p-5 shadow-sm lg:order-none lg:col-start-2 lg:row-start-2">
            <h2 className="mb-4 text-base font-semibold text-white">
              {t?.orderSummary ?? "Resumen del pedido"}
            </h2>
            <div className="space-y-4">
              <div className="flex items-start justify-between border-b border-white/10 pb-4">
                <div>
                  <p className="text-sm text-zinc-400">
                    {queryCreditPackId ? t?.credits ?? "Créditos" : t?.plan ?? "Plan"}
                  </p>
                  <p className="mt-1 text-sm font-medium text-white">
                    {queryCreditPackId
                      ? `${selectedCreditPack?.name ?? ""} · ${selectedCreditPack?.credits ?? 0} ${t?.credits ?? "créditos"}`
                      : queryPlan
                        ? planDisplayNames[queryPlan]
                        : ""}
                  </p>
                </div>
              </div>

              {!queryCreditPackId && (
              <div className="flex items-start justify-between border-b border-white/10 pb-4">
                <div>
                  <p className="text-sm text-zinc-400">
                    {t?.interval ?? "Periodicidad"}
                  </p>
                </div>
                <div className="flex gap-2">
                  {INTERVAL_OPTIONS.map((interval) => {
                    const isSelected = isIntervalSelected(interval);
                    const intervalClassName = isSelected
                      ? "rounded-md border border-[#6000FC] bg-[#6000FC] px-3 py-2 text-xs font-medium text-zinc-950 transition-colors"
                      : "rounded-md border border-white/10 bg-white/[0.02] px-3 py-2 text-xs font-medium text-zinc-300 transition-colors hover:border-white/20 hover:text-white";

                    return (
                      <button
                        key={interval}
                        type="button"
                        onClick={() => selectInterval(interval)}
                        aria-pressed={isSelected}
                        className={intervalClassName}
                      >
                        {intervalLabels[interval]}
                      </button>
                    );
                  })}
                </div>
              </div>
              )}

              <div className="flex items-start justify-between border-b border-white/10 pb-4">
                <div>
                  <p className="text-sm text-zinc-400">
                    {t?.price ?? "Precio"}
                  </p>
                </div>
                <div>
                  <p className="text-base font-semibold text-white">
                    {selectedPrice}
                  </p>
                </div>
              </div>

              <div className="flex items-start justify-between pt-1">
                <div>
                  <p className="text-sm font-semibold text-zinc-300">
                    {t?.total ?? "Total"}
                  </p>
                </div>
                <div>
                  <p className="text-lg font-bold text-white">
                    {selectedPrice}
                  </p>
                </div>
              </div>
            </div>
          </section>

          <section className="order-3 rounded-xl border border-white/10 bg-white/[0.03] p-5 shadow-sm lg:order-none lg:col-start-2 lg:row-start-3">
            <h2 className="mb-4 text-base font-semibold text-white">
              {t?.paymentMethod ?? "Método de pago"}
            </h2>
            <div className="flex flex-wrap items-center gap-3 rounded-lg border border-white/10 bg-white/[0.02] p-3">
              <button
                type="button"
                onClick={() => setSelectedPaymentMethod("card")}
                aria-pressed={selectedPaymentMethod === "card"}
                className={`flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                  selectedPaymentMethod === "card"
                    ? "bg-white/[0.08] text-white shadow-sm"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                <span>💳</span>
                {t?.cardMethod ?? "Tarjeta bancaria"}
              </button>

            </div>
          
            <CardFormWrapper />

              <div
                className="
                  mt-6
                  rounded-lg
                  border
                  border-white/10
                  bg-white/[0.02]
                  p-4
                "
              >
                <div className="flex items-start gap-3">
                  <div className="text-sm leading-relaxed text-zinc-300">
                    <p className="mb-1 font-medium text-white">
                      {t?.acceptTerms ?? "Aceptación de términos"}
                    </p>
                    <label htmlFor="accept-terms" className="flex items-start gap-3">
                      <input
                        type="checkbox"
                        id="accept-terms"
                        checked={accepted}
                        onChange={() => setAccepted(!accepted)}
                        className="mt-0.5 h-4 w-4 shrink-0 rounded border-white/30 bg-white/[0.02] text-[#6000FC] focus:ring-[#6000FC]"
                      />
                      <span>
                        {t?.acceptTermsText ?? "Al continuar, aceptas el contrato de servicio."}{" "}
                        <Link
                          href={`/${locale}/legal/terminos`}
                          className="text-[#6000FC] underline hover:text-[#6000FC]/80"
                        >
                          Contrato de Servicio
                        </Link>
                        , la{" "}
                        <Link
                          href={`/${locale}/legal/privacidad`}
                          className="text-[#6000FC] underline hover:text-[#6000FC]/80"
                        >
                          Política de Privacidad
                        </Link>
                        {queryPlan && !queryCreditPackId && (
                          <>
                            {" y la "}
                            <Link
                              href={`/${locale}/contrato/${queryPlan}/${queryInterval}`}
                              className="text-[#6000FC] underline hover:text-[#6000FC]/80"
                            >
                              Política de Cancelación
                            </Link>
                          </>
                        )}
                        .
                      </span>
                    </label>
                  </div>
                </div>
              </div>

            {error && (
              <p role="alert" className="mb-3 text-sm text-red-400">
                {error}
              </p>
            )}
            <button
              type="submit"
              form="checkout-form"
              disabled={
                loading ||
                !accepted ||
                !isPriceValid ||
                !stripeInstance
              }
              className="mt-8 w-full rounded-xl bg-[#6000FC] px-6 py-3.5 text-sm font-semibold text-zinc-950 transition hover:bg-[#6000FC]/90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading
                ? t?.confirming ?? "Procesando..."
                : queryCreditPackId
                  ? t?.packButton ?? "Comprar créditos ahora"
                  : t?.confirmOrder ?? "Confirmar suscripción y pagar"}
            </button>
            {checkoutStatus === "pending-confirmation" && (
              <div className="mt-3 flex items-center justify-center gap-2 animate-pulse">
                <div className="h-2 w-2 rounded-full bg-[#6000FC]"></div>
                <p className="text-xs font-medium text-[#6000FC]">
                  Confirmando pago con el servidor...
                </p>
              </div>
            )}
            {checkoutStatus === "confirmed" && (
              <div className="mt-3 flex items-center justify-center gap-2">
                <div className="h-2 w-2 rounded-full bg-green-500"></div>
                <p className="text-xs font-medium text-green-500">
                  Pago confirmado. Redirigiendo...
                </p>
              </div>
            )}
            {checkoutStatus === "error" && (
              <div className="mt-3 flex items-center justify-center gap-2">
                <div className="h-2 w-2 rounded-full bg-red-500"></div>
                <p className="text-xs font-medium text-red-500">
                  Error al confirmar el pago.
                </p>
              </div>
            )}
            <div className="mt-3 flex flex-col items-center gap-3">
              <p className="text-center text-xs font-medium text-zinc-400">
                {billing?.paymentSecure ?? "Secure payment processing guaranteed"}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-3">
                <img
                  src="https://res.cloudinary.com/dekh6hwys/image/upload/v1796907707/visa-logo-visa-icon-transparent-free-png_a7uvfs.webp"
                  alt="Visa"
                  loading="lazy"
                  decoding="async"
                  className="h-6 w-auto max-w-[84px] object-contain"
                />
                <img
                  src="https://res.cloudinary.com/dekh6hwys/image/upload/v1796910394/mastercard-logo_gs14mg.png"
                  alt="Mastercard"
                  loading="lazy"
                  decoding="async"
                  className="h-6 w-auto max-w-[84px] object-contain"
                />
                <img
                  src="https://res.cloudinary.com/dekh6hwys/image/upload/v1796910310/amex-logo_eqewxo.png"
                  alt="American Express"
                  loading="lazy"
                  decoding="async"
                  className="h-6 w-auto max-w-[84px] object-contain"
                />
                <img
                  src="https://res.cloudinary.com/dekh6hwys/image/upload/v1796909759/Tarjeta_DCMSE_1800x1008.png_ulesar.webp"
                  alt="Diners Club"
                  loading="lazy"
                  decoding="async"
                  className="h-6 w-auto max-w-[84px] object-contain"
                />
                <img
                  src="https://res.cloudinary.com/dekh6hwys/image/upload/v1796910171/avp4llh9u_snv6gs.webp"
                  alt="Discover"
                  loading="lazy"
                  decoding="async"
                  className="h-6 w-auto max-w-[84px] object-contain"
                />
                <img
                  src="https://res.cloudinary.com/dekh6hwys/image/upload/v1796910137/logo-jcb_pzm0s5.png"
                  alt="JCB"
                  loading="lazy"
                  decoding="async"
                  className="h-6 w-auto max-w-[84px] object-contain"
                />
              </div>
            </div>

          </section>

          <section className="order-1 rounded-xl border border-white/10 bg-white/[0.03] p-5 shadow-sm lg:order-none lg:col-start-1 lg:row-start-2 lg:row-span-2">
              <h2 className="mb-5 text-base font-semibold text-white">
                {billing?.title ?? "Billing details"}
              </h2>
            <form
              id="checkout-form"
              onSubmit={handleSubmit}
              className="space-y-4"
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="billingName"
                    className="
                      block
                      text-xs
                      font-medium
                      text-zinc-400
                      mb-1
                    "
                  >
                      {billing?.name ?? "Name or business name"}
                  </label>
                  <input
                    id="billingName"
                    type="text"
                    value={billingDetails.name}
                    onChange={(e) =>
                      setBillingDetails((prev) => ({
                        ...prev,
                        name: e.target.value,
                      }))
                    }
                    required
                    className="
                      w-full
                      rounded-md
                      border
                      border-white/10
                      bg-white/[0.02]
                      px-3
                      py-2
                      text-sm
                      text-zinc-100
                      placeholder:text-zinc-500
                      focus:border-[#6000FC]
                      focus:ring-1
                      focus:ring-[#6000FC]
                      transition
                    "
                    placeholder={billing?.namePlaceholder ?? "Your name or company"}
                  />
                </div>

                <div>
                  <label
                    htmlFor="billingEmail"
                    className="
                      block
                      text-xs
                      font-medium
                      text-zinc-400
                      mb-1
                    "
                  >
                      {billing?.email ?? "Email address"}
                  </label>
                  <input
                    id="billingEmail"
                    type="email"
                    value={billingDetails.email}
                    onChange={(e) =>
                      setBillingDetails((prev) => ({
                        ...prev,
                        email: e.target.value,
                      }))
                    }
                    required
                    className="
                      w-full
                      rounded-md
                      border
                      border-white/10
                      bg-white/[0.02]
                      px-3
                      py-2
                      text-sm
                      text-zinc-100
                      placeholder:text-zinc-500
                      focus:border-[#6000FC]
                      focus:ring-1
                      focus:ring-[#6000FC]
                      transition
                    "
                    placeholder={billing?.emailPlaceholder ?? "you@email.com"}
                  />
                </div>
              </div>

              <div className="mt-6 sm:col-span-2">
                <h2 className="mb-4 text-base font-semibold text-white">
                  {shipping?.shippingAddress ?? "Dirección de envío"}
                </h2>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="shippingStreetAddress"
                      className="block text-xs font-medium text-zinc-400 mb-1"
                    >
                      {shipping?.streetAddress ?? "Calle y número"}
                    </label>
                    <input
                      id="shippingStreetAddress"
                      type="text"
                      value={billingDetails.streetAddress}
                      onChange={(e) =>
                        setBillingDetails((prev) => ({
                          ...prev,
                          streetAddress: e.target.value,
                        }))
                      }
                      required
                      className="
                        w-full
                        rounded-md
                        border
                        border-white/10
                        bg-white/[0.02]
                        px-3
                        py-2
                        text-sm
                        text-zinc-100
                        placeholder:text-zinc-500
                        focus:border-[#6000FC]
                        focus:ring-1
                        focus:ring-[#6000FC]
                        transition
                      "
                      placeholder="Calle y número"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="shippingApartment"
                      className="block text-xs font-medium text-zinc-400 mb-1"
                    >
                      {shipping?.apartment ?? "Apartamento, suite, etc. (opcional)"}
                    </label>
                    <input
                      id="shippingApartment"
                      type="text"
                      value={billingDetails.apartment}
                      onChange={(e) =>
                        setBillingDetails((prev) => ({
                          ...prev,
                          apartment: e.target.value,
                        }))
                      }
                      className="
                        w-full
                        rounded-md
                        border
                        border-white/10
                        bg-white/[0.02]
                        px-3
                        py-2
                        text-sm
                        text-zinc-100
                        placeholder:text-zinc-500
                        focus:border-[#6000FC]
                        focus:ring-1
                        focus:ring-[#6000FC]
                        transition
                      "
                      placeholder="Apartamento, suite, etc."
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="shippingCity"
                      className="block text-xs font-medium text-zinc-400 mb-1"
                    >
                      {shipping?.city ?? "Ciudad"}
                    </label>
                    <input
                      id="shippingCity"
                      type="text"
                      value={billingDetails.city}
                      onChange={(e) =>
                        setBillingDetails((prev) => ({
                          ...prev,
                          city: e.target.value,
                        }))
                      }
                      required
                      className="
                        w-full
                        rounded-md
                        border
                        border-white/10
                        bg-white/[0.02]
                        px-3
                        py-2
                        text-sm
                        text-zinc-100
                        placeholder:text-zinc-500
                        focus:border-[#6000FC]
                        focus:ring-1
                        focus:ring-[#6000FC]
                        transition
                      "
                      placeholder="Ciudad"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="shippingStateProvince"
                      className="block text-xs font-medium text-zinc-400 mb-1"
                    >
                      {shipping?.stateProvince ?? "Provincia / Estado"}
                    </label>
                    <input
                      id="shippingStateProvince"
                      type="text"
                      value={billingDetails.stateProvince}
                      onChange={(e) =>
                        setBillingDetails((prev) => ({
                          ...prev,
                          stateProvince: e.target.value,
                        }))
                      }
                      required
                      className="
                        w-full
                        rounded-md
                        border
                        border-white/10
                        bg-white/[0.02]
                        px-3
                        py-2
                        text-sm
                        text-zinc-100
                        placeholder:text-zinc-500
                        focus:border-[#6000FC]
                        focus:ring-1
                        focus:ring-[#6000FC]
                        transition
                      "
                      placeholder="Provincia / Estado"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="shippingPostalCode"
                      className="block text-xs font-medium text-zinc-400 mb-1"
                    >
                      {shipping?.postalCode ?? "Código postal"}
                    </label>
                    <input
                      id="shippingPostalCode"
                      type="text"
                      value={billingDetails.postalCode}
                      onChange={(e) =>
                        setBillingDetails((prev) => ({
                          ...prev,
                          postalCode: e.target.value,
                        }))
                      }
                      required
                      className="
                        w-full
                        rounded-md
                        border
                        border-white/10
                        bg-white/[0.02]
                        px-3
                        py-2
                        text-sm
                        text-zinc-100
                        placeholder:text-zinc-500
                        focus:border-[#6000FC]
                        focus:ring-1
                        focus:ring-[#6000FC]
                        transition
                      "
                      placeholder="Código postal"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="shippingCountry"
                      className="block text-xs font-medium text-zinc-400 mb-1"
                    >
                      {shipping?.country ?? "País"}
                    </label>
                    <select
                      id="shippingCountry"
                      value={billingDetails.country}
                      onChange={(e) =>
                        setBillingDetails((prev) => ({
                          ...prev,
                          country: e.target.value,
                        }))
                      }
                      required
                      className="
                        w-full
                        rounded-md
                        border
                        border-white/10
                        bg-[#09090b]
                        px-3
                        py-2
                        text-sm
                        text-zinc-100
                        appearance-none
                        focus:border-[#6000FC]
                        focus:ring-1
                        focus:ring-[#6000FC]
                        transition
                        cursor-pointer
                      "
                    >
                      <option value="ES">España</option>
                      <option value="AR">Argentina</option>
                      <option value="MX">México</option>
                      <option value="CL">Chile</option>
                      <option value="CO">Colombia</option>
                      <option value="PE">Perú</option>
                      <option value="IT">Italia</option>
                      <option value="US">Estados Unidos</option>
                      <option value="BR">Brasil</option>
                      <option value="FR">Francia</option>
                      <option value="DE">Alemania</option>
                      <option value="GB">Reino Unido</option>
                      <option value="CA">Canadá</option>
                      <option value="PT">Portugal</option>
                      <option value="UY">Uruguay</option>
                      <option value="EC">Ecuador</option>
                      <option value="VE">Venezuela</option>
                      <option value="DO">República Dominicana</option>
                      <option value="GT">Guatemala</option>
                      <option value="BO">Bolivia</option>
                      <option value="PY">Paraguay</option>
                      <option value="HN">Honduras</option>
                      <option value="SV">El Salvador</option>
                      <option value="NI">Nicaragua</option>
                      <option value="CR">Costa Rica</option>
                      <option value="PA">Panamá</option>
                      <option value="CU">Cuba</option>
                      <option value="PR">Puerto Rico</option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="shippingPhone"
                      className="block text-xs font-medium text-zinc-400 mb-1"
                    >
                      {shipping?.phone ?? "Teléfono"}
                    </label>
                    <input
                      id="shippingPhone"
                      type="tel"
                      value={billingDetails.phone}
                      onChange={(e) =>
                        setBillingDetails((prev) => ({
                          ...prev,
                          phone: e.target.value,
                        }))
                      }
                      required
                      className="
                        w-full
                        rounded-md
                        border
                        border-white/10
                        bg-white/[0.02]
                        px-3
                        py-2
                        text-sm
                        text-zinc-100
                        placeholder:text-zinc-500
                        focus:border-[#6000FC]
                        focus:ring-1
                        focus:ring-[#6000FC]
                        transition
                      "
                      placeholder="+34 600 000 000"
                    />
                  </div>
                </div>
              </div>


            </form>
          </section>

        </div>
      </main>

    </div>
  );
}
