"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import {
  ArrowLeft,
  Crop,
  Download,
  Eraser,
  FolderOpen,
  Languages,
  Minimize2,
  Moon,
  Sparkles,
  Sun,
  Wand2,
} from "lucide-react";
import { useLocale } from "@/components/providers/locale-provider";
import { BrandLogo } from "@/components/studio/brand-logo";
import type { ToolId } from "@/lib/image-engine/types";
import { cn } from "@/lib/utils/cn";

interface StudioHeaderProps {
  activeTool: ToolId;
  onSelectTool: (tool: ToolId) => void;
  hasImage: boolean;
  onGoHome: () => void;
  onPickNewImage: () => void;
  onTriggerExport?: () => void;
  isExporting?: boolean;
}

const TOOL_ITEMS: Array<{
  id: ToolId;
  icon: typeof Crop;
  labelKey: "transform" | "compress" | "removeBg" | "enhance" | "extras";
}> = [
  { id: "transform", icon: Crop, labelKey: "transform" },
  { id: "compress", icon: Minimize2, labelKey: "compress" },
  { id: "remove-bg", icon: Eraser, labelKey: "removeBg" },
  { id: "enhance", icon: Sparkles, labelKey: "enhance" },
  { id: "extras", icon: Wand2, labelKey: "extras" },
];

export function StudioHeader({
  activeTool,
  onSelectTool,
  hasImage,
  onGoHome,
  onPickNewImage,
  onTriggerExport,
  isExporting = false,
}: StudioHeaderProps) {
  const { locale, toggleLocale, t } = useLocale();
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const isDark = mounted ? resolvedTheme === "dark" : true;

  return (
    <header className="sticky top-0 z-40 shrink-0 border-b border-zinc-200/85 bg-white/90 backdrop-blur-md dark:border-zinc-800/85 dark:bg-zinc-950/90">
      <div className="mx-auto flex h-16 w-full items-center justify-between gap-2 px-4 lg:grid lg:grid-cols-[1fr_auto_1fr] lg:items-center lg:gap-4 lg:px-6">
        {/* Column 1: Brand + explicit Home button while editing */}
        <div className="flex items-center justify-self-start gap-2">
          <button
            type="button"
            onClick={onGoHome}
            title={hasImage ? t.nav.backHome : t.brand.name}
            className="group flex shrink-0 items-center gap-2.5 rounded-lg whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
          >
            <BrandLogo className="h-9 w-9 transition-transform duration-150 group-hover:scale-[1.04]" />
            <span className="text-base font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              {t.brand.name}
            </span>
          </button>

          {hasImage && (
            <>
              <span className="h-5 w-px bg-zinc-200 dark:bg-zinc-800" aria-hidden="true" />
              <button
                type="button"
                onClick={onGoHome}
                title={t.nav.backHome}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-zinc-200/90 bg-zinc-50 px-2.5 text-xs font-medium whitespace-nowrap text-zinc-700 transition-colors hover:border-zinc-300 hover:bg-zinc-100 hover:text-zinc-950 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-50"
              >
                <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
                <span>{t.nav.home}</span>
              </button>
            </>
          )}
        </div>

        {/* Column 2: Dead-centered 5-Tool Suite Switcher */}
        <nav
          aria-label="Image Tools"
          className="hidden items-center gap-1 justify-self-center rounded-xl border border-zinc-200/85 bg-zinc-100/85 p-1 lg:flex dark:border-zinc-800 dark:bg-zinc-900/95"
        >
          {TOOL_ITEMS.map(({ id, icon: Icon, labelKey }) => {
            const active = activeTool === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectTool(id)}
                className={cn(
                  "flex items-center gap-2 rounded-lg px-3.5 py-2 text-[13.5px] font-medium whitespace-nowrap transition-all",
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
          {hasImage && (
            <button
              type="button"
              onClick={onPickNewImage}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 text-[13px] font-medium whitespace-nowrap text-zinc-700 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:border-zinc-700/80 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <FolderOpen className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">{t.nav.replaceImage}</span>
            </button>
          )}

          {hasImage && onTriggerExport && (
            <button
              type="button"
              onClick={onTriggerExport}
              disabled={isExporting}
              className="hidden h-9 items-center gap-1.5 rounded-lg bg-zinc-900 px-3.5 text-[13px] font-semibold whitespace-nowrap text-white shadow-sm transition-colors hover:bg-zinc-800 disabled:opacity-60 sm:inline-flex dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
            >
              <Download className="h-4 w-4 shrink-0" />
              <span>{t.nav.exportBtn}</span>
            </button>
          )}

          <button
            type="button"
            onClick={toggleLocale}
            title={t.nav.switchLang}
            aria-label={t.nav.switchLang}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 text-[13px] font-semibold whitespace-nowrap text-zinc-700 transition-colors hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <Languages className="h-4 w-4 shrink-0 text-zinc-500 dark:text-zinc-400" />
            <span>{locale.toUpperCase()}</span>
          </button>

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

      {/* Compact mobile/tablet tool strip */}
      <div className="flex items-center gap-1.5 overflow-x-auto border-t border-zinc-200/75 bg-white/95 px-3 py-2 lg:hidden dark:border-zinc-800/80 dark:bg-zinc-950/95">
        {TOOL_ITEMS.map(({ id, icon: Icon, labelKey }) => {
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
    </header>
  );
}
