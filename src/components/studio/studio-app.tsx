"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState, type ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Info, Loader2 } from "lucide-react";
import { useLocale } from "@/components/providers/locale-provider";
import { useStudioSession } from "@/components/providers/studio-session-provider";
import { DropzoneStage } from "@/components/studio/dropzone-stage";
import { StudioHeader } from "@/components/studio/studio-header";
import { createLoadedImageFromFile } from "@/lib/image-engine/transform";
import {
  detectTargetToolForFiles,
  getRouteForTool,
  getSuiteForTool,
  isImageFile,
  isPdfFile,
  type AnyToolId,
  type SuiteId,
} from "@/lib/tool-routes";
import { cn } from "@/lib/utils/cn";

function WorkspaceLoading() {
  return (
    <main className="studio-dot-grid flex flex-1 items-center justify-center p-8">
      <div className="flex items-center gap-2.5 rounded-full border border-zinc-200 bg-white/90 px-4 py-2 text-xs font-medium text-zinc-600 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/90 dark:text-zinc-300">
        <Loader2 className="h-4 w-4 animate-spin text-orange-500" />
        <span>Loading workspace…</span>
      </div>
    </main>
  );
}

// Lazy-load every heavy workspace so initial page JS stays lean & fast
const TransformWorkspace = dynamic(
  () =>
    import("@/components/tools/transform/transform-workspace").then(
      (m) => m.TransformWorkspace
    ),
  { ssr: false, loading: WorkspaceLoading }
);
const CompressWorkspace = dynamic(
  () =>
    import("@/components/tools/compress/compress-workspace").then(
      (m) => m.CompressWorkspace
    ),
  { ssr: false, loading: WorkspaceLoading }
);
const RemoveBgWorkspace = dynamic(
  () =>
    import("@/components/tools/remove-bg/remove-bg-workspace").then(
      (m) => m.RemoveBgWorkspace
    ),
  { ssr: false, loading: WorkspaceLoading }
);
const EnhanceWorkspace = dynamic(
  () =>
    import("@/components/tools/enhance/enhance-workspace").then(
      (m) => m.EnhanceWorkspace
    ),
  { ssr: false, loading: WorkspaceLoading }
);
const ExtrasWorkspace = dynamic(
  () =>
    import("@/components/tools/extras/extras-workspace").then(
      (m) => m.ExtrasWorkspace
    ),
  { ssr: false, loading: WorkspaceLoading }
);
const PdfMergeWorkspace = dynamic(
  () =>
    import("@/components/tools/pdf/pdf-merge-workspace").then(
      (m) => m.PdfMergeWorkspace
    ),
  { ssr: false, loading: WorkspaceLoading }
);
const PdfOrganizeWorkspace = dynamic(
  () =>
    import("@/components/tools/pdf/pdf-organize-workspace").then(
      (m) => m.PdfOrganizeWorkspace
    ),
  { ssr: false, loading: WorkspaceLoading }
);
const PdfImageWorkspace = dynamic(
  () =>
    import("@/components/tools/pdf/pdf-image-workspace").then(
      (m) => m.PdfImageWorkspace
    ),
  { ssr: false, loading: WorkspaceLoading }
);
const PdfWatermarkWorkspace = dynamic(
  () =>
    import("@/components/tools/pdf/pdf-watermark-workspace").then(
      (m) => m.PdfWatermarkWorkspace
    ),
  { ssr: false, loading: WorkspaceLoading }
);
const DocConvertWorkspace = dynamic(
  () =>
    import("@/components/tools/docs/doc-convert-workspace").then(
      (m) => m.DocConvertWorkspace
    ),
  { ssr: false, loading: WorkspaceLoading }
);

export type ToastTone = "default" | "success" | "error";

interface ToastState {
  id: number;
  message: string;
  tone: ToastTone;
}

interface StudioAppProps {
  initialSuite?: SuiteId;
  initialTool?: AnyToolId;
}

export function StudioApp({
  initialSuite = "images",
  initialTool = "transform",
}: StudioAppProps) {
  const { t } = useLocale();
  const router = useRouter();
  const {
    image,
    imageBatchFiles,
    pdfFiles,
    docFile,
    exportTriggerRef,
    setActiveImage,
    setImageBatchFiles,
    setPdfFiles,
    setDocFile,
    clearAll,
  } = useStudioSession();

  const [activeSuite, setActiveSuite] = useState<SuiteId>(initialSuite);
  const [activeTool, setActiveTool] = useState<AnyToolId>(initialTool);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const showToast = useCallback((message: string, tone: ToastTone = "success") => {
    const id = Date.now();
    setToast({ id, message, tone });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, 2600);
  }, []);

  const navigateToTool = useCallback(
    (nextTool: AnyToolId) => {
      const nextSuite = getSuiteForTool(nextTool);
      setActiveSuite(nextSuite);
      setActiveTool(nextTool);
      const route = getRouteForTool(nextTool);
      router.replace(route.path, { scroll: false });
    },
    [router]
  );

  const handleSelectSuite = useCallback(
    (nextSuite: SuiteId) => {
      if (nextSuite === activeSuite) return;
      navigateToTool(nextSuite === "images" ? "transform" : "pdf-merge");
    },
    [activeSuite, navigateToTool]
  );

  const handleSmartFiles = useCallback(
    async (files: File[], preferredTool?: AnyToolId) => {
      const detected = detectTargetToolForFiles(files, activeSuite, activeTool);
      if (!detected) {
        setErrorMessage(t.dropzone.unsupportedFile);
        return;
      }
      setErrorMessage(null);

      const targetTool = preferredTool ?? detected.tool;

      try {
        if (detected.kind === "pdf") {
          const validPdfs = files.filter(isPdfFile);
          if (targetTool === "doc-convert") {
            setDocFile(validPdfs[0]);
          } else {
            setPdfFiles(validPdfs);
          }
          navigateToTool(targetTool);
          return;
        }

        if (detected.kind === "doc") {
          setDocFile(files[0]);
          navigateToTool("doc-convert");
          return;
        }

        const validImages = files.filter(isImageFile);
        if (validImages.length === 0) {
          setErrorMessage(t.dropzone.unsupportedFile);
          return;
        }

        if (targetTool === "pdf-image") {
          setImageBatchFiles(validImages);
          navigateToTool("pdf-image");
          return;
        }

        const primary = validImages[0];
        const nextLoaded = await createLoadedImageFromFile(primary);
        setActiveImage(nextLoaded, validImages.length > 1 ? validImages : []);
        navigateToTool(targetTool);
      } catch {
        setErrorMessage(t.dropzone.unsupportedFile);
      }
    },
    [
      activeSuite,
      activeTool,
      navigateToTool,
      setActiveImage,
      setDocFile,
      setImageBatchFiles,
      setPdfFiles,
      t.dropzone.unsupportedFile,
    ]
  );

  const handleUseInImageStudio = useCallback(
    async (blob: Blob, filename: string, targetTool: AnyToolId = "transform") => {
      const nextFile = new File([blob], filename, { type: blob.type || "image/png" });
      const loaded = await createLoadedImageFromFile(nextFile);
      setActiveImage(loaded, []);
      navigateToTool(targetTool);
      showToast(t.toast.appliedToStudio, "success");
    },
    [navigateToTool, setActiveImage, showToast, t.toast.appliedToStudio]
  );

  const handleSelectImageSample = useCallback(
    async (kind: "landscape" | "portrait") => {
      const { generateSampleFile } = await import("@/lib/image-engine/sample-images");
      const sampleFile = await generateSampleFile(kind);
      await handleSmartFiles([sampleFile]);
    },
    [handleSmartFiles]
  );

  const handleSelectDocSample = useCallback(
    async (kind: "pdf" | "docx" | "csv") => {
      const { generateSampleDocFile } = await import("@/lib/doc-engine/sample-docs");
      const sampleFile = await generateSampleDocFile(kind);
      const preferred: AnyToolId | undefined =
        kind === "pdf"
          ? activeTool.startsWith("pdf-") || activeTool === "doc-convert"
            ? activeTool
            : "pdf-organize"
          : "doc-convert";
      await handleSmartFiles([sampleFile], preferred);
    },
    [activeTool, handleSmartFiles]
  );

  const handleFileInput = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length > 0) void handleSmartFiles(files);
    e.target.value = "";
  };

  const handleGoHome = useCallback(() => {
    clearAll();
    setErrorMessage(null);
    router.replace("/", { scroll: false });
  }, [clearAll, router]);

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            void handleSmartFiles([file]);
            return;
          }
        }
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [handleSmartFiles]);

  const openFilePicker = () => fileInputRef.current?.click();

  const hasFileForCurrentTool = (() => {
    switch (activeTool) {
      case "pdf-merge":
      case "pdf-organize":
      case "pdf-watermark":
        return pdfFiles.length > 0;
      case "pdf-image":
        return pdfFiles.length > 0 || imageBatchFiles.length > 0;
      case "doc-convert":
        return docFile !== null || pdfFiles.length > 0;
      default:
        return image !== null;
    }
  })();

  const handleTriggerHeaderExport = () => {
    if (exportTriggerRef.current) {
      exportTriggerRef.current();
    } else {
      // Fallback: click the primary export button inside the active workspace
      const btn = document.querySelector<HTMLButtonElement>(
        'main aside button:not(:disabled)[class*="bg-zinc-900"], main aside button:not(:disabled)[class*="bg-emerald-600"]'
      );
      btn?.click();
    }
  };

  const renderWorkspace = () => {
    if (!hasFileForCurrentTool) {
      return (
        <DropzoneStage
          activeSuite={activeSuite}
          activeTool={activeTool}
          onFilesSelected={(files) => void handleSmartFiles(files)}
          onSelectImageSample={handleSelectImageSample}
          onSelectDocSample={handleSelectDocSample}
          onSelectTool={navigateToTool}
          onOpenPicker={openFilePicker}
          errorMessage={errorMessage}
        />
      );
    }

    switch (activeTool) {
      case "compress":
        return image ? (
          <CompressWorkspace
            image={image}
            initialBatchFiles={imageBatchFiles}
            onUseInStudio={(blob, name) => handleUseInImageStudio(blob, name, "transform")}
            onExportingChange={setIsExporting}
            onNotify={showToast}
          />
        ) : null;
      case "remove-bg":
        return image ? (
          <RemoveBgWorkspace
            image={image}
            onUseInStudio={(blob, name) => handleUseInImageStudio(blob, name, "transform")}
            onExportingChange={setIsExporting}
            onNotify={showToast}
          />
        ) : null;
      case "enhance":
        return image ? (
          <EnhanceWorkspace
            image={image}
            onUseInStudio={(blob, name) => handleUseInImageStudio(blob, name, "transform")}
            onExportingChange={setIsExporting}
            onNotify={showToast}
          />
        ) : null;
      case "extras":
        return image ? (
          <ExtrasWorkspace
            image={image}
            onUseInStudio={(blob, name) => handleUseInImageStudio(blob, name, "transform")}
            onExportingChange={setIsExporting}
            onNotify={showToast}
          />
        ) : null;
      case "pdf-merge":
        return (
          <PdfMergeWorkspace
            files={pdfFiles}
            onFilesChange={setPdfFiles}
            onOpenInOrganize={(mergedFile) => {
              setPdfFiles([mergedFile]);
              navigateToTool("pdf-organize");
            }}
            onExportingChange={setIsExporting}
            onNotify={showToast}
          />
        );
      case "pdf-organize":
        return pdfFiles[0] ? (
          <PdfOrganizeWorkspace
            file={pdfFiles[0]}
            onExportingChange={setIsExporting}
            onNotify={showToast}
          />
        ) : null;
      case "pdf-image":
        return (
          <PdfImageWorkspace
            pdfFile={pdfFiles[0] ?? null}
            imageFiles={imageBatchFiles}
            onEditBlobInImageStudio={(blob, name) =>
              handleUseInImageStudio(blob, name, "transform")
            }
            onExportingChange={setIsExporting}
            onNotify={showToast}
          />
        );
      case "pdf-watermark":
        return pdfFiles[0] ? (
          <PdfWatermarkWorkspace
            file={pdfFiles[0]}
            onExportingChange={setIsExporting}
            onNotify={showToast}
          />
        ) : null;
      case "doc-convert": {
        const targetFile = docFile ?? pdfFiles[0];
        return targetFile ? (
          <DocConvertWorkspace
            file={targetFile}
            onExportingChange={setIsExporting}
            onNotify={showToast}
          />
        ) : null;
      }
      case "transform":
      default:
        return image ? (
          <TransformWorkspace
            image={image}
            onUseInStudio={(blob, name) => handleUseInImageStudio(blob, name, "transform")}
            onExportingChange={setIsExporting}
            onNotify={showToast}
          />
        ) : null;
    }
  };

  return (
    <div className="flex min-h-screen flex-col lg:h-screen lg:overflow-hidden">
      <input
        ref={fileInputRef}
        type="file"
        multiple={
          activeTool === "compress" ||
          activeTool === "pdf-merge" ||
          activeTool === "pdf-image"
        }
        accept="image/*,.pdf,.docx,.md,.markdown,.txt,.html,.htm,.csv,.json"
        onChange={handleFileInput}
        className="hidden"
      />

      <StudioHeader
        activeSuite={activeSuite}
        activeTool={activeTool}
        onSelectSuite={handleSelectSuite}
        onSelectTool={navigateToTool}
        hasActiveFile={hasFileForCurrentTool}
        onGoHome={handleGoHome}
        onPickNewFile={openFilePicker}
        onTriggerExport={handleTriggerHeaderExport}
        isExporting={isExporting}
      />

      {renderWorkspace()}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed bottom-5 left-1/2 z-50 -translate-x-1/2"
        >
          <div
            className={cn(
              "inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold shadow-xl backdrop-blur-md",
              toast.tone === "success" &&
                "border-emerald-500/30 bg-zinc-950/92 text-emerald-300 dark:bg-zinc-100/95 dark:text-emerald-700",
              toast.tone === "error" &&
                "border-rose-500/30 bg-zinc-950/92 text-rose-300 dark:bg-zinc-100/95 dark:text-rose-700",
              toast.tone === "default" &&
                "border-zinc-700/60 bg-zinc-950/92 text-zinc-100 dark:border-zinc-300 dark:bg-zinc-100/95 dark:text-zinc-900"
            )}
          >
            {toast.tone === "success" ? (
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
            ) : toast.tone === "error" ? (
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            ) : (
              <Info className="h-3.5 w-3.5 shrink-0" />
            )}
            <span>{toast.message}</span>
          </div>
        </div>
      )}
    </div>
  );
}
