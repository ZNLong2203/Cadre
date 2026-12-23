"use client";

import { useState, type DragEvent } from "react";
import {
  ArrowRightLeft,
  CheckCircle2,
  Crop,
  Eraser,
  FileImage,
  FilePlus2,
  FileStack,
  Layers,
  Loader2,
  Minimize2,
  Sparkles,
  Stamp,
  Upload,
  Wand2,
} from "lucide-react";
import { useLocale } from "@/components/providers/locale-provider";
import type { DocSampleKind } from "@/lib/doc-engine/sample-docs";
import type { SampleKind } from "@/lib/image-engine/sample-images";
import { GITHUB_URL } from "@/lib/site-config";
import type { AnyToolId, SuiteId } from "@/lib/tool-routes";
import { cn } from "@/lib/utils/cn";

interface DropzoneStageProps {
  activeSuite: SuiteId;
  activeTool: AnyToolId;
  onFilesSelected: (files: File[]) => void;
  onSelectImageSample: (kind: SampleKind) => Promise<void>;
  onSelectDocSample: (kind: DocSampleKind) => Promise<void>;
  onSelectTool: (tool: AnyToolId) => void;
  onOpenPicker: () => void;
  errorMessage: string | null;
}

const TOOL_DICT_KEY: Record<
  AnyToolId,
  | "transform"
  | "compress"
  | "removeBg"
  | "enhance"
  | "extras"
  | "pdfMerge"
  | "pdfOrganize"
  | "pdfImage"
  | "pdfWatermark"
  | "docConvert"
> = {
  transform: "transform",
  compress: "compress",
  "remove-bg": "removeBg",
  enhance: "enhance",
  extras: "extras",
  "pdf-merge": "pdfMerge",
  "pdf-organize": "pdfOrganize",
  "pdf-image": "pdfImage",
  "pdf-watermark": "pdfWatermark",
  "doc-convert": "docConvert",
};

const ALL_CARDS: Array<{
  id: AnyToolId;
  suite: SuiteId;
  icon: typeof Crop;
  accent: string;
}> = [
  { id: "transform", suite: "images", icon: Crop, accent: "bg-zinc-100 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100" },
  { id: "compress", suite: "images", icon: Minimize2, accent: "bg-emerald-500/10 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300" },
  { id: "remove-bg", suite: "images", icon: Eraser, accent: "bg-orange-500/10 text-orange-700 dark:bg-orange-500/15 dark:text-orange-300" },
  { id: "enhance", suite: "images", icon: Sparkles, accent: "bg-amber-500/10 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300" },
  { id: "extras", suite: "images", icon: Wand2, accent: "bg-sky-500/10 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300" },
  { id: "pdf-merge", suite: "docs", icon: FileStack, accent: "bg-rose-500/10 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300" },
  { id: "pdf-organize", suite: "docs", icon: Layers, accent: "bg-amber-500/10 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300" },
  { id: "pdf-image", suite: "docs", icon: FileImage, accent: "bg-teal-500/10 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300" },
  { id: "pdf-watermark", suite: "docs", icon: Stamp, accent: "bg-zinc-100 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100" },
  { id: "doc-convert", suite: "docs", icon: ArrowRightLeft, accent: "bg-sky-500/10 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300" },
];

export function DropzoneStage({
  activeSuite,
  activeTool,
  onFilesSelected,
  onSelectImageSample,
  onSelectDocSample,
  onSelectTool,
  onOpenPicker,
  errorMessage,
}: DropzoneStageProps) {
  const { t } = useLocale();
  const [isDragging, setIsDragging] = useState(false);
  const [loadingSample, setLoadingSample] = useState<string | null>(null);
  const [gridFilter, setGridFilter] = useState<"all" | "images" | "docs">("all");

  const activeKey = TOOL_DICT_KEY[activeTool];
  const hero = t.dropzone.toolHero[activeKey];
  const activeCard = ALL_CARDS.find((c) => c.id === activeTool) ?? ALL_CARDS[0];
  const ActiveIcon = activeCard.icon;

  const visibleCards =
    gridFilter === "all"
      ? ALL_CARDS
      : ALL_CARDS.filter((c) => c.suite === gridFilter);

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.currentTarget === e.target) setIsDragging(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const files = Array.from(e.dataTransfer.files ?? []);
    if (files.length > 0) {
      onFilesSelected(files);
    }
  };

  const runSample = async (id: string, fn: () => Promise<void>) => {
    setLoadingSample(id);
    try {
      await fn();
    } finally {
      setLoadingSample(null);
    }
  };

  return (
    <main className="studio-dot-grid flex-1 overflow-y-auto">
      <div className="mx-auto flex max-w-5xl flex-col items-center px-4 py-10 sm:px-6 sm:py-12">
        {/* Contextual tool hero */}
        <div className="mb-7 flex max-w-2xl flex-col items-center text-center">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white/95 px-3 py-1 text-xs font-medium text-zinc-700 shadow-xs dark:border-zinc-800 dark:bg-zinc-900/95 dark:text-zinc-300">
            <ActiveIcon className="h-3.5 w-3.5 text-orange-500" />
            <span>{t.nav[activeKey]}</span>
            <span className="text-zinc-300 dark:text-zinc-700">·</span>
            <span className="text-zinc-500 dark:text-zinc-400">{t.dropzone.badge}</span>
          </div>

          <h1 className="text-balance text-3xl font-bold tracking-tight text-zinc-950 sm:text-4xl dark:text-zinc-50">
            {hero.title}
          </h1>
          <p className="mt-3 text-pretty text-sm leading-relaxed text-zinc-600 sm:text-base dark:text-zinc-400">
            {hero.subtitle}
          </p>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            {hero.highlights.map((chip) => (
              <span
                key={chip}
                className="rounded-full border border-zinc-200/80 bg-white/80 px-2.5 py-0.5 text-[11.5px] font-medium text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900/80 dark:text-zinc-300"
              >
                {chip}
              </span>
            ))}
          </div>
        </div>

        {/* Smart Universal Dropzone */}
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={onOpenPicker}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onOpenPicker();
            }
          }}
          className={cn(
            "group relative flex w-full max-w-3xl cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-11 text-center transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 sm:py-12",
            isDragging
              ? "scale-[1.01] border-orange-500 bg-orange-500/10 shadow-xl shadow-orange-500/10 dark:border-orange-400 dark:bg-orange-500/10"
              : "border-zinc-300/90 bg-white/90 shadow-sm backdrop-blur-sm hover:border-orange-500/60 hover:bg-white dark:border-zinc-700/85 dark:bg-zinc-900/80 dark:hover:border-orange-400/60 dark:hover:bg-zinc-900"
          )}
        >
          <div
            className={cn(
              "relative mb-4 flex h-15 w-15 items-center justify-center rounded-2xl bg-zinc-900 text-zinc-50 shadow-lg shadow-black/15 transition-transform duration-200 dark:bg-zinc-100 dark:text-zinc-950",
              isDragging ? "scale-110" : "group-hover:scale-105"
            )}
          >
            {isDragging ? (
              <Upload className="h-7 w-7 animate-bounce" />
            ) : (
              <FilePlus2 className="h-7 w-7" />
            )}
            <span className="absolute -top-1 -right-1 h-3.5 w-3.5 rounded-full border-2 border-white bg-orange-500 dark:border-zinc-900" />
          </div>

          <span className="inline-flex h-10 items-center justify-center rounded-xl bg-zinc-900 px-5 text-sm font-semibold text-white shadow-sm transition-colors group-hover:bg-orange-600 dark:bg-zinc-100 dark:text-zinc-950 dark:group-hover:bg-orange-500 dark:group-hover:text-white">
            {isDragging ? t.dropzone.dropActive : hero.cta}
          </span>
          <p className="mt-2.5 text-xs text-zinc-500 sm:text-sm dark:text-zinc-400">
            {t.dropzone.pasteHint}
          </p>
          <p className="mt-2 rounded-full bg-zinc-100 px-3 py-1 font-mono text-[11px] text-zinc-600 dark:bg-zinc-800/90 dark:text-zinc-400">
            {t.dropzone.formatsHint}
          </p>

          {errorMessage && (
            <p
              onClick={(e) => e.stopPropagation()}
              className="mt-4 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-700 dark:text-rose-300"
            >
              {errorMessage}
            </p>
          )}
        </div>

        {/* Sample quick-start buttons tailored to active suite */}
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
            {t.dropzone.trySample}
          </span>

          {activeSuite === "images" ? (
            <>
              <button
                type="button"
                disabled={loadingSample !== null}
                onClick={() => runSample("landscape", () => onSelectImageSample("landscape"))}
                className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3.5 py-1.5 text-xs font-medium text-zinc-700 shadow-xs transition-all hover:border-orange-500/60 hover:text-zinc-950 disabled:opacity-60 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-orange-400/60"
              >
                {loadingSample === "landscape" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <span className="h-3 w-4 rounded-[2px] bg-gradient-to-br from-slate-800 via-orange-500 to-amber-300" />
                )}
                <span>{t.dropzone.sampleLandscape}</span>
              </button>
              <button
                type="button"
                disabled={loadingSample !== null}
                onClick={() => runSample("portrait", () => onSelectImageSample("portrait"))}
                className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3.5 py-1.5 text-xs font-medium text-zinc-700 shadow-xs transition-all hover:border-orange-500/60 hover:text-zinc-950 disabled:opacity-60 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-orange-400/60"
              >
                {loadingSample === "portrait" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <span className="h-4 w-3 rounded-[2px] bg-gradient-to-br from-zinc-900 via-sky-500 to-orange-400" />
                )}
                <span>{t.dropzone.samplePortrait}</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                disabled={loadingSample !== null}
                onClick={() => runSample("pdf", () => onSelectDocSample("pdf"))}
                className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3.5 py-1.5 text-xs font-medium text-zinc-700 shadow-xs transition-all hover:border-orange-500/60 hover:text-zinc-950 disabled:opacity-60 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-orange-400/60"
              >
                {loadingSample === "pdf" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <FileStack className="h-3.5 w-3.5 text-rose-500" />
                )}
                <span>{t.dropzone.samplePdf}</span>
              </button>
              <button
                type="button"
                disabled={loadingSample !== null}
                onClick={() => runSample("docx", () => onSelectDocSample("docx"))}
                className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3.5 py-1.5 text-xs font-medium text-zinc-700 shadow-xs transition-all hover:border-orange-500/60 hover:text-zinc-950 disabled:opacity-60 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-orange-400/60"
              >
                {loadingSample === "docx" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <ArrowRightLeft className="h-3.5 w-3.5 text-sky-500" />
                )}
                <span>{t.dropzone.sampleDocx}</span>
              </button>
              <button
                type="button"
                disabled={loadingSample !== null}
                onClick={() => runSample("csv", () => onSelectDocSample("csv"))}
                className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3.5 py-1.5 text-xs font-medium text-zinc-700 shadow-xs transition-all hover:border-orange-500/60 hover:text-zinc-950 disabled:opacity-60 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-orange-400/60"
              >
                {loadingSample === "csv" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Layers className="h-3.5 w-3.5 text-emerald-500" />
                )}
                <span>{t.dropzone.sampleCsv}</span>
              </button>
            </>
          )}
        </div>

        {/* Simple 3-step onboarding strip */}
        <div className="mt-7 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-zinc-500 dark:text-zinc-400">
          {t.dropzone.steps.map((step) => (
            <span key={step} className="inline-flex items-center gap-1.5 font-medium">
              <span className="h-1.5 w-1.5 rounded-full bg-orange-500/80" />
              {step}
            </span>
          ))}
        </div>

        {/* Filterable 10-Tool Directory */}
        <section className="mt-10 w-full">
          <div className="mb-4 flex flex-col items-center justify-between gap-3 sm:flex-row">
            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                {t.dropzone.roadmapTitle}
              </h2>
              <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-500">
                {t.dropzone.roadmapSubtitle}
              </p>
            </div>
            <div className="flex rounded-lg border border-zinc-200 bg-white p-0.5 text-xs font-medium dark:border-zinc-800 dark:bg-zinc-900">
              {(["all", "images", "docs"] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setGridFilter(tab)}
                  className={cn(
                    "rounded-md px-3 py-1 transition-colors",
                    gridFilter === tab
                      ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950"
                      : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
                  )}
                >
                  {tab === "all"
                    ? t.suites.all
                    : tab === "images"
                      ? t.suites.images
                      : t.suites.docs}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {visibleCards.map(({ id, icon: Icon, accent }) => {
              const key = TOOL_DICT_KEY[id];
              const info = t.roadmap[key];
              const isSelected = activeTool === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => onSelectTool(id)}
                  className={cn(
                    "group flex flex-col items-start rounded-xl border p-4 text-left transition-all",
                    isSelected
                      ? "border-orange-500 bg-white shadow-md ring-1 ring-orange-500/30 dark:border-orange-400 dark:bg-zinc-900"
                      : "border-zinc-200/85 bg-white/85 shadow-xs hover:border-zinc-400 hover:bg-white dark:border-zinc-800/85 dark:bg-zinc-900/70 dark:hover:border-zinc-600 dark:hover:bg-zinc-900"
                  )}
                >
                  <div className="mb-3 flex w-full items-center justify-between">
                    <div
                      className={cn(
                        "flex h-9 w-9 items-center justify-center rounded-lg",
                        accent
                      )}
                    >
                      <Icon className="h-4.5 w-4.5" />
                    </div>
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold",
                        isSelected
                          ? "bg-orange-500/15 text-orange-700 dark:text-orange-300"
                          : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                      )}
                    >
                      <CheckCircle2 className="h-3 w-3" />
                      {t.nav.ready}
                    </span>
                  </div>
                  <h3
                    className={cn(
                      "text-[13px] font-semibold transition-colors",
                      isSelected
                        ? "text-orange-600 dark:text-orange-400"
                        : "text-zinc-900 group-hover:text-orange-600 dark:text-zinc-100 dark:group-hover:text-orange-400"
                    )}
                  >
                    {info.title}
                  </h3>
                  <p className="mt-1 text-[11.5px] leading-relaxed text-zinc-500 dark:text-zinc-400">
                    {info.desc}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Compact crawlable FAQ */}
        <section className="mt-14 w-full border-t border-zinc-200/80 pt-10 dark:border-zinc-800/80">
          <h2 className="mb-5 text-center text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            {t.faq.title}
          </h2>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {t.faq.items.map((item) => (
              <div
                key={item.question}
                className="rounded-xl border border-zinc-200/80 bg-white/75 p-4 dark:border-zinc-800/80 dark:bg-zinc-900/60"
              >
                <h3 className="text-[13px] font-semibold text-zinc-900 dark:text-zinc-100">
                  {item.question}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                  {item.answer}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Minimal open-source footer */}
        <footer className="mt-10 flex w-full flex-wrap items-center justify-between gap-2 border-t border-zinc-200/70 pt-5 text-xs text-zinc-500 dark:border-zinc-800/70 dark:text-zinc-400">
          <span>{t.footer.openSourceNote}</span>
          <div className="flex items-center gap-4">
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noreferrer"
              className="font-medium text-zinc-700 transition-colors hover:text-orange-600 dark:text-zinc-300 dark:hover:text-orange-400"
            >
              {t.footer.githubLink}
            </a>
            <span className="text-zinc-300 dark:text-zinc-700">·</span>
            <span>{t.footer.mitLicense}</span>
          </div>
        </footer>
      </div>
    </main>
  );
}
