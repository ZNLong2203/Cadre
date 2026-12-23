"use client";

import { useEffect, useRef, useState } from "react";
import { useTheme } from "next-themes";
import {
  ArrowLeft,
  ArrowRightLeft,
  Check,
  ChevronDown,
  Crop,
  Download,
  Eraser,
  FileImage,
  FileStack,
  FileText,
  FolderOpen,
  Image as ImageIcon,
  Languages,
  Layers,
  Minimize2,
  Moon,
  Sparkles,
  Stamp,
  Sun,
  Wand2,
} from "lucide-react";
import { useLocale } from "@/components/providers/locale-provider";
import { BrandLogo } from "@/components/studio/brand-logo";
import { SUPPORTED_LOCALES } from "@/lib/i18n/dictionaries";
import type { AnyToolId, DocToolId, ImageToolId, SuiteId } from "@/lib/tool-routes";
import { cn } from "@/lib/utils/cn";

interface StudioHeaderProps {
  activeSuite: SuiteId;
  activeTool: AnyToolId;
  onSelectSuite: (suite: SuiteId) => void;
  onSelectTool: (tool: AnyToolId) => void;
  hasActiveFile: boolean;
  onGoHome: () => void;
  onPickNewFile: () => void;
  onTriggerExport?: () => void;
  isExporting?: boolean;
}

const IMAGE_NAV_ITEMS: Array<{
  id: ImageToolId;
  icon: typeof Crop;
  labelKey: "transform" | "compress" | "removeBg" | "enhance" | "extras";
}> = [
  { id: "transform", icon: Crop, labelKey: "transform" },
  { id: "compress", icon: Minimize2, labelKey: "compress" },
  { id: "remove-bg", icon: Eraser, labelKey: "removeBg" },
  { id: "enhance", icon: Sparkles, labelKey: "enhance" },
  { id: "extras", icon: Wand2, labelKey: "extras" },
];

const DOC_NAV_ITEMS: Array<{
  id: DocToolId;
  icon: typeof FileStack;
  labelKey: "pdfMerge" | "pdfOrganize" | "pdfImage" | "pdfWatermark" | "docConvert";
}> = [
  { id: "pdf-merge", icon: FileStack, labelKey: "pdfMerge" },
  { id: "pdf-organize", icon: Layers, labelKey: "pdfOrganize" },
  { id: "pdf-image", icon: FileImage, labelKey: "pdfImage" },
  { id: "pdf-watermark", icon: Stamp, labelKey: "pdfWatermark" },
  { id: "doc-convert", icon: ArrowRightLeft, labelKey: "docConvert" },
];

export function StudioHeader({
  activeSuite,
  activeTool,
  onSelectSuite,
  onSelectTool,
  hasActiveFile,
  onGoHome,
  onPickNewFile,
  onTriggerExport,
  isExporting = false,
}: StudioHeaderProps) {
  const { locale, setLocale, t } = useLocale();
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const langMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!langOpen) return;
    const onMouseDown = (e: MouseEvent) => {
      if (langMenuRef.current && !langMenuRef.current.contains(e.target as Node)) {
        setLangOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLangOpen(false);
    };
    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [langOpen]);

  const activeLocaleMeta =
    SUPPORTED_LOCALES.find((item) => item.code === locale) ?? SUPPORTED_LOCALES[0];

  const isDark = mounted ? resolvedTheme === "dark" : true;
  const navItems = activeSuite === "images" ? IMAGE_NAV_ITEMS : DOC_NAV_ITEMS;

  return (
    <header className="sticky top-0 z-40 shrink-0 border-b border-zinc-200/85 bg-white/90 backdrop-blur-md dark:border-zinc-800/85 dark:bg-zinc-950/90">
      <div className="mx-auto flex h-16 w-full items-center justify-between gap-2 px-4 lg:grid lg:grid-cols-[1fr_auto_1fr] lg:items-center lg:gap-4 lg:px-6">
        {/* Column 1: Brand + Suite Switcher + explicit Home button when editing */}
        <div className="flex items-center justify-self-start gap-2.5">
          <button
            type="button"
            onClick={onGoHome}
            title={hasActiveFile ? t.nav.backHome : t.brand.name}
            className="group flex shrink-0 items-center gap-2 rounded-lg whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
          >
            <BrandLogo className="h-9 w-9 transition-transform duration-150 group-hover:scale-[1.04]" />
            <span className="text-base font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              {t.brand.name}
            </span>
          </button>

          <span className="hidden h-5 w-px bg-zinc-200 sm:block dark:bg-zinc-800" aria-hidden="true" />

          {/* Clean Suite Switcher */}
          <div
            role="tablist"
            aria-label="Workspace suite"
            className="hidden items-center rounded-lg border border-zinc-200/90 bg-zinc-100/90 p-0.5 sm:flex dark:border-zinc-800 dark:bg-zinc-900"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeSuite === "images"}
              onClick={() => onSelectSuite("images")}
              className={cn(
                "inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold whitespace-nowrap transition-all",
                activeSuite === "images"
                  ? "bg-white text-zinc-950 shadow-xs dark:bg-zinc-800 dark:text-zinc-50"
                  : "text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
              )}
            >
              <ImageIcon className="h-3.5 w-3.5" />
              <span>{t.suites.images}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeSuite === "docs"}
              onClick={() => onSelectSuite("docs")}
              className={cn(
                "inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold whitespace-nowrap transition-all",
                activeSuite === "docs"
                  ? "bg-white text-zinc-950 shadow-xs dark:bg-zinc-800 dark:text-zinc-50"
                  : "text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
              )}
            >
              <FileText className="h-3.5 w-3.5" />
              <span>{t.suites.docs}</span>
            </button>
          </div>

          {hasActiveFile && (
            <button
              type="button"
              onClick={onGoHome}
              title={t.nav.backHome}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-zinc-200/90 bg-zinc-50 px-2 text-xs font-medium whitespace-nowrap text-zinc-700 transition-colors hover:border-zinc-300 hover:bg-zinc-100 hover:text-zinc-950 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-50"
            >
              <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden xl:inline">{t.nav.home}</span>
            </button>
          )}
        </div>

        {/* Column 2: Dead-centered 5-Tool Suite Switcher */}
        <nav
          aria-label={activeSuite === "images" ? "Image Tools" : "PDF and Document Tools"}
          className="hidden items-center gap-1 justify-self-center rounded-xl border border-zinc-200/85 bg-zinc-100/85 p-1 lg:flex dark:border-zinc-800 dark:bg-zinc-900/95"
        >
          {navItems.map(({ id, icon: Icon, labelKey }) => {
            const active = activeTool === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectTool(id)}
                className={cn(
                  "flex items-center gap-1.5 rounded-lg px-3 py-2 text-[13px] font-medium whitespace-nowrap transition-all",
                  active
                    ? "bg-white text-zinc-950 shadow-sm dark:bg-zinc-800 dark:text-zinc-50"
                    : "text-zinc-600 hover:bg-white/60 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800/60 dark:hover:text-zinc-100"
                )}
              >
                <Icon
                  className={cn(
                    "h-4 w-4 shrink-0",
                    active
                      ? "text-orange-500 dark:text-orange-400"
                      : "text-zinc-500 dark:text-zinc-400"
                  )}
                />
                <span>{t.nav[labelKey]}</span>
              </button>
            );
          })}
        </nav>

        {/* Column 3: Right actions */}
        <div className="flex shrink-0 items-center justify-self-end gap-2">
          {hasActiveFile && (
            <button
              type="button"
              onClick={onPickNewFile}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 text-[13px] font-medium whitespace-nowrap text-zinc-700 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:border-zinc-700/80 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <FolderOpen className="h-4 w-4 shrink-0" />
              <span className="hidden xl:inline">{t.nav.replaceFile}</span>
            </button>
          )}

          {hasActiveFile && onTriggerExport && (
            <button
              type="button"
              onClick={onTriggerExport}
              disabled={isExporting}
              className="hidden h-9 items-center gap-1.5 rounded-lg bg-zinc-900 px-3.5 text-[13px] font-semibold whitespace-nowrap text-white shadow-sm transition-colors hover:bg-zinc-800 disabled:opacity-60 sm:inline-flex dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
            >
              <Download className="h-4 w-4 shrink-0" />
              <span className="hidden xl:inline">{t.nav.exportBtn}</span>
            </button>
          )}

          <div ref={langMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setLangOpen((prev) => !prev)}
              title={t.nav.switchLang}
              aria-label={t.nav.switchLang}
              aria-haspopup="menu"
              aria-expanded={langOpen}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 text-[13px] font-semibold whitespace-nowrap text-zinc-700 transition-colors hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <Languages className="h-4 w-4 shrink-0 text-zinc-500 dark:text-zinc-400" />
              <span>{activeLocaleMeta.short}</span>
              <ChevronDown className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
            </button>

            {langOpen && (
              <div
                role="menu"
                aria-label={t.nav.switchLang}
                className="absolute right-0 mt-1.5 w-36 overflow-hidden rounded-xl border border-zinc-200 bg-white p-1 shadow-xl shadow-black/10 dark:border-zinc-800 dark:bg-zinc-900 dark:shadow-black/40"
              >
                {SUPPORTED_LOCALES.map((item) => {
                  const selected = locale === item.code;
                  return (
                    <button
                      key={item.code}
                      type="button"
                      role="menuitemradio"
                      aria-checked={selected}
                      onClick={() => {
                        setLocale(item.code);
                        setLangOpen(false);
                      }}
                      className={cn(
                        "flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-xs font-medium transition-colors",
                        selected
                          ? "bg-orange-500/10 text-orange-700 dark:bg-orange-500/15 dark:text-orange-300"
                          : "text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
                      )}
                    >
                      <span>{item.label}</span>
                      {selected && <Check className="h-3.5 w-3.5 shrink-0 text-orange-500" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setTheme(isDark ? "light" : "dark")}
            title={t.nav.toggleTheme}
            aria-label={t.nav.toggleTheme}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700 transition-colors hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            {mounted ? (
              isDark ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4 text-zinc-700" />
              )
            ) : (
              <Sun className="h-4 w-4 opacity-50" />
            )}
          </button>
        </div>
      </div>

      {/* Compact mobile/tablet suite + tool strip */}
      <div className="flex flex-col gap-1.5 border-t border-zinc-200/75 bg-white/95 px-3 py-2 lg:hidden dark:border-zinc-800/80 dark:bg-zinc-950/95">
        <div className="flex gap-1 sm:hidden">
          <button
            type="button"
            onClick={() => onSelectSuite("images")}
            className={cn(
              "flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold",
              activeSuite === "images"
                ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950"
                : "bg-zinc-100 text-zinc-600 dark:bg-zinc-900 dark:text-zinc-400"
            )}
          >
            <ImageIcon className="h-3.5 w-3.5" />
            <span>{t.suites.images}</span>
          </button>
          <button
            type="button"
            onClick={() => onSelectSuite("docs")}
            className={cn(
              "flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold",
              activeSuite === "docs"
                ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950"
                : "bg-zinc-100 text-zinc-600 dark:bg-zinc-900 dark:text-zinc-400"
            )}
          >
            <FileText className="h-3.5 w-3.5" />
            <span>{t.suites.docs}</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto">
          {navItems.map(({ id, icon: Icon, labelKey }) => {
            const active = activeTool === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectTool(id)}
                className={cn(
                  "flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-medium whitespace-nowrap transition-colors",
                  active
                    ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950"
                    : "bg-zinc-100 text-zinc-600 dark:bg-zinc-900 dark:text-zinc-400"
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{t.nav[labelKey]}</span>
              </button>
            );
          })}
        </div>
      </div>
    </header>
  );
}
