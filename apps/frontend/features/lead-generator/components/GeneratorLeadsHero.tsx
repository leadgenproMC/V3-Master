export default function GeneratorLeadsHero({
  dictionary,
}: {
  dictionary: Record<string, any>;
}) {
  return (
    <section>

      <h1 className="text-2xl font-semibold text-white">
        {dictionary.title}
      </h1>

      <p className="mt-2 max-w-xl text-sm text-zinc-400 sm:text-base">
        {dictionary.subtitle}
      </p>

    </section>
  );
}
