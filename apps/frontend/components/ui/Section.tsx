type SectionProps = {
  children: React.ReactNode;
  className?: string;
};

export default function Section({
  children,
  className = "",
}: SectionProps) {
  return (
    <section className={`py-24 lg:py-32 ${className}`}>
      {children}
    </section>
  );
}


