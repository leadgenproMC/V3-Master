"use client";

type CreditsCardProps = {
  initialCredits: number;
  dailyCredits: number;
  promotionalCredits: number;
  balance: number;
  consumedCredits: number;
  dictionary: {
    cards?: Partial<{
      initial: string;
      daily: string;
      promotional: string;
      available: string;
      consumed: string;
    }>;
    initial?: string;
    daily?: string;
    promotional?: string;
    available?: string;
    consumed?: string;
  };
};

export default function CreditsCard({
  initialCredits,
  dailyCredits,
  promotionalCredits,
  balance,
  consumedCredits,
  dictionary,
}: CreditsCardProps) {

    const labels = dictionary.cards ?? dictionary;
const items = [
    {
      label: labels.initial,
      value: initialCredits,
    },
    {
      label: labels.daily,
      value: dailyCredits,
    },
    {
      label: labels.promotional,
      value: promotionalCredits,
    },
    {
      label: labels.available,
      value: balance,
    },
    {
      label: labels.consumed,
      value: consumedCredits,
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">

      {items.map((item, index) => (
        <div
          key={index}
          className="
            rounded-lg
            border
            border-white/10
            bg-white/[0.04]
            px-4
            py-3
            transition-colors
            hover:border-white/15
            hover:bg-white/[0.06]
          "
        >

          <p className="text-xs text-white/50">
            {item.label}
          </p>

          <p className="mt-1 text-xl font-semibold tracking-tight text-white">
            {item.value}
          </p>

        </div>
      ))}

    </div>
  );
}

