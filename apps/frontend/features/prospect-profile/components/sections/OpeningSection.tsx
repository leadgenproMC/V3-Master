"use client";

import { Sparkles } from "lucide-react";

import { AIConversation } from "../base";

export function OpeningSection({
  leadId,
  workspaceId,
  locale,
  dictionary,
}: {
  leadId: string;
  workspaceId: string;
  locale: string;
  dictionary: any;
}) {
  return (
    <section className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03] min-h-[60vh]">
      <div className="p-5 sm:p-8">
        <div className="flex flex-col gap-6">
          <div className="flex items-start gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.02] text-white/65">
              <Sparkles size={20} strokeWidth={1.7} />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] uppercase tracking-[0.18em] text-white/30">
                {dictionary.openingTitle}
              </p>
              <h1 className="mt-2 break-words text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                {dictionary.title}
              </h1>
              <p className="mt-2 text-sm text-white/40">
                {dictionary.openingDesc}
              </p>
            </div>
          </div>
          <div className="rounded-xl border border-[#6000FF]/15 bg-[#6000FF]/[0.035] p-5 sm:p-6">
            <p className="text-sm leading-6 text-white/55">
              {dictionary.openingText}
            </p>
            <AIConversation
              leadId={leadId}
              workspaceId={workspaceId}
              language={locale}
              title={dictionary.aiButton}
              description={dictionary.openingDesc}
              text={dictionary.openingText}
              errorMessage={dictionary.aiError}
              placeholder={dictionary.aiPlaceholder}
              analyzingText={dictionary.aiAnalyzing}
              sendText={dictionary.aiSend}
              availableText={dictionary.aiAvailable}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
