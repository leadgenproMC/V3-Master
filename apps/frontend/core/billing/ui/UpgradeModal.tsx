"use client";

export function UpgradeModal({ upgrade }: any) {
  if (!upgrade?.required) return null;

  return (
    <div className="fixed bottom-4 right-4 bg-black text-white p-4 rounded">
      <p>Has alcanzado el límite de uso</p>
      <p>Recomendado: {upgrade.suggestedPlan}</p>
      <button>Actualizar plan</button>
    </div>
  );
}


