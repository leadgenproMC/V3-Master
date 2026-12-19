"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowRight,
  BrainCircuit,
  Building2,
  CalendarDays,
  ChartColumnIncreasing,
  Compass,
  Database,
  Eye,
  Globe2,
  LayoutDashboard,
  Megaphone,
  Search,
  ShieldCheck,
  Sparkles,
  UserRound,
  Workflow,
} from "lucide-react";

import type { HowItWorksDictionary } from "@/core/i18n/get-dictionary";

interface HowItWorksPresentationProps {
  copy: HowItWorksDictionary;
  locale: string;
  workspaceId?: string;
}

const domainIcons = {
  "lead-generator": Search,
  "lead-finder": Database,
  "prospect-profile": UserRound,
  "marketing-approach": Compass,
  "prospect-workspace": Building2,
  "workspace-editor": Workflow,
  campaigns: Megaphone,
  analytics: ChartColumnIncreasing,
  statistics: ChartColumnIncreasing,
  markets: Globe2,
  calendar: CalendarDays,
  dashboard: LayoutDashboard,
};

function RevealOnScroll({
  children,
  delay = 0,
}: {
  children: React.ReactNode;
  delay?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const element = ref.current;

    if (!element) {
      return;
    }

    if (
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      !("IntersectionObserver" in window)
    ) {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.unobserve(element);
        }
      },
      {
        threshold: 0.08,
        rootMargin: "0px 0px -36px 0px",
      },
    );

    observer.observe(element);

    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${delay}ms` }}
      className={`transform transition-all duration-700 ease-out motion-reduce:transition-none ${
        visible ? "translate-y-0 opacity-100" : "translate-y-5 opacity-0"
      }`}
    >
      {children}
    </div>
  );
}

export default function HowItWorksPresentation({
  copy,
  locale,
  workspaceId,
}: HowItWorksPresentationProps) {
  return (
    <div className="mx-auto w-full max-w-6xl text-white">
      <section className="flex min-h-[65svh] flex-col justify-center py-10 sm:min-h-[72svh] sm:py-16">
        <RevealOnScroll>
          <div className="max-w-4xl">
            <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-violet-300/15 bg-violet-500/[0.07] px-3 py-1.5 text-xs font-medium tracking-wide text-violet-100/80">
              <Sparkles size={14} strokeWidth={1.7} />
              {copy.overviewEyebrow}
            </p>
            <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              {copy.title}
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-white/55 sm:text-base sm:leading-7">
              {copy.subtitle}
            </p>
          </div>

          <div className="mt-10 grid gap-5 rounded-2xl border border-white/10 bg-white/[0.025] p-5 sm:mt-14 sm:p-8 lg:grid-cols-[minmax(0,1fr)_220px] lg:items-end">
            <div>
              <p className="text-xs font-medium uppercase tracking-[0.16em] text-violet-200/60">
                {copy.overviewHeading}
              </p>
              <p className="mt-3 max-w-3xl text-base leading-7 text-white/70 sm:text-lg sm:leading-8">
                {copy.overviewBody}
              </p>
            </div>
            <a
              href="#dominios"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-white/10 bg-white/[0.04] px-4 text-sm font-medium text-white/75 transition hover:border-violet-300/25 hover:bg-violet-500/[0.08] hover:text-white"
            >
              {copy.domainsHeading}
              <ArrowDown size={15} strokeWidth={1.8} />
            </a>
          </div>
        </RevealOnScroll>
      </section>

      <section id="dominios" className="scroll-mt-24 pt-8 sm:pt-12">
        <RevealOnScroll>
          <div className="mb-8 max-w-3xl sm:mb-12">
            <p className="text-xs font-medium uppercase tracking-[0.16em] text-violet-200/60">
              {copy.domainsHeading}
            </p>
            <h2 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
              {copy.domainsIntro}
            </h2>
          </div>
        </RevealOnScroll>

        <div className="relative">
          <div className="absolute bottom-10 left-5 top-10 hidden w-px bg-gradient-to-b from-violet-400/40 via-white/10 to-emerald-300/30 sm:block lg:left-8" />
          <div className="space-y-5 sm:space-y-8">
            {copy.domains.map((domain, index) => {
              const Icon =
                domainIcons[domain.id as keyof typeof domainIcons] ?? Database;

              return (
                <RevealOnScroll key={domain.id} delay={Math.min(index % 3, 2) * 70}>
                  <article className="relative grid min-h-[45svh] items-center gap-5 rounded-2xl border border-white/10 bg-[#0d0c12] p-5 sm:min-h-[52svh] sm:grid-cols-[72px_minmax(0,1fr)] sm:gap-8 sm:p-8 lg:min-h-[58svh] lg:p-12">
                    <div className="relative z-10 flex h-12 w-12 items-center justify-center rounded-xl border border-violet-300/20 bg-violet-500/[0.08] text-violet-100/80 sm:ml-[-1px] sm:h-14 sm:w-14 lg:ml-[-5px]">
                      <Icon size={22} strokeWidth={1.6} />
                    </div>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                        <span className="font-mono text-xs tracking-[0.12em] text-white/35">
                          {String(index + 1).padStart(2, "0")} /{" "}
                          {String(copy.domains.length).padStart(2, "0")}
                        </span>
                        <span className="h-px w-8 bg-white/15" />
                        <span className="font-mono text-xs text-white/35">
                          {domain.id}
                        </span>
                        <span className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-violet-300/15 bg-violet-500/[0.06] px-2.5 py-1 text-[11px] text-violet-100/70">
                          <BrainCircuit size={12} strokeWidth={1.7} />
                          {copy.aiBadge}
                        </span>
                      </div>

                      <h3 className="mt-5 text-2xl font-semibold tracking-tight sm:mt-7 sm:text-3xl">
                        {domain.name}
                      </h3>
                      <p className="mt-4 max-w-3xl text-lg leading-7 text-white/75 sm:text-xl sm:leading-8">
                        {domain.responsibility}
                      </p>
                      <p className="mt-4 max-w-2xl text-sm leading-7 text-white/45 sm:text-base">
                        {domain.description}
                      </p>
                    </div>
                  </article>
                </RevealOnScroll>
              );
            })}
          </div>
        </div>
      </section>

      <section className="grid gap-5 py-16 sm:py-24 lg:grid-cols-2 lg:gap-8">
        <RevealOnScroll>
          <article className="h-full rounded-2xl border border-white/10 bg-white/[0.025] p-6 sm:p-8">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-violet-300/15 bg-violet-500/[0.07] text-violet-100/75">
              <Workflow size={20} strokeWidth={1.6} />
            </div>
            <h2 className="mt-5 text-xl font-semibold sm:text-2xl">
              {copy.architectureHeading}
            </h2>
            <p className="mt-4 rounded-lg border border-violet-300/15 bg-violet-500/[0.06] p-4 text-sm font-medium leading-6 text-violet-50/85 sm:text-base">
              {copy.architectureRule}
            </p>
            <p className="mt-4 text-sm leading-7 text-white/50">
              {copy.architectureBody}
            </p>
          </article>
        </RevealOnScroll>

        <RevealOnScroll delay={90}>
          <article className="h-full rounded-2xl border border-white/10 bg-white/[0.025] p-6 sm:p-8">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-emerald-300/15 bg-emerald-400/[0.06] text-emerald-100/75">
              <ShieldCheck size={20} strokeWidth={1.6} />
            </div>
            <h2 className="mt-5 text-xl font-semibold sm:text-2xl">
              {copy.privacyHeading}
            </h2>
            <p className="mt-3 text-sm leading-7 text-white/50">
              {copy.privacyBody}
            </p>
            <ul className="mt-5 space-y-4">
              {copy.privacyPrinciples.map((principle) => (
                <li key={principle.title} className="flex gap-3">
                  <Eye
                    size={16}
                    strokeWidth={1.7}
                    className="mt-0.5 shrink-0 text-emerald-100/60"
                  />
                  <div>
                    <p className="text-sm font-medium text-white/80">
                      {principle.title}
                    </p>
                    <p className="mt-1 text-sm leading-6 text-white/45">
                      {principle.description}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </article>
        </RevealOnScroll>
      </section>

      <RevealOnScroll>
        <section className="mb-8 rounded-2xl border border-violet-300/15 bg-gradient-to-br from-violet-500/[0.09] via-white/[0.025] to-transparent p-6 sm:mb-12 sm:p-10">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-violet-300/20 bg-violet-500/[0.08] text-violet-100/80">
            <BrainCircuit size={21} strokeWidth={1.6} />
          </div>
          <h2 className="mt-5 text-2xl font-semibold tracking-tight sm:text-3xl">
            {copy.aiHeading}
          </h2>
          <div className="mt-5 grid gap-5 text-sm leading-7 text-white/55 sm:grid-cols-2 sm:text-base">
            <p>{copy.aiBody}</p>
            <p className="border-l border-violet-300/20 pl-4 text-white/75 sm:pl-5">
              {copy.aiControl}
            </p>
          </div>
        </section>
      </RevealOnScroll>

      <RevealOnScroll>
        <section className="mb-8 flex flex-col gap-5 rounded-2xl border border-white/10 bg-white/[0.025] p-6 sm:mb-14 sm:flex-row sm:items-end sm:justify-between sm:p-8">
          <div className="max-w-3xl">
            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.15em] text-white/40">
              <ChartColumnIncreasing size={15} strokeWidth={1.6} />
              LeadGenPro
            </div>
            <h2 className="mt-4 text-2xl font-semibold tracking-tight sm:text-3xl">
              {copy.closingTitle}
            </h2>
            <p className="mt-3 text-sm leading-7 text-white/50 sm:text-base">
              {copy.closingBody}
            </p>
          </div>
          <Link
            href={
              workspaceId
                ? `/${locale}/workspace/${workspaceId}`
                : `/${locale}/registro`
            }
            className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg border border-violet-300/20 bg-violet-500/[0.12] px-5 text-sm font-semibold text-violet-50 transition hover:border-violet-300/35 hover:bg-violet-500/[0.2]"
          >
            {copy.button}
            <ArrowRight size={16} strokeWidth={1.7} />
          </Link>
        </section>
      </RevealOnScroll>
    </div>
  );
}
