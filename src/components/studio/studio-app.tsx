"use client";

import { useCallback, useEffect, useRef, useState, type ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Info } from "lucide-react";
import { useLocale } from "@/components/providers/locale-provider";
import { useStudioSession } from "@/components/providers/studio-session-provider";
import { DropzoneStage } from "@/components/studio/dropzone-stage";
import { StudioHeader } from "@/components/studio/studio-header";
import { CompressWorkspace } from "@/components/tools/compress/compress-workspace";
import { DocConvertWorkspace } from "@/components/tools/docs/doc-convert-workspace";
import { EnhanceWorkspace } from "@/components/tools/enhance/enhance-workspace";
import { ExtrasWorkspace } from "@/components/tools/extras/extras-workspace";
import { PdfImageWorkspace } from "@/components/tools/pdf/pdf-image-workspace";
import { PdfMergeWorkspace } from "@/components/tools/pdf/pdf-merge-workspace";
import { PdfOrganizeWorkspace } from "@/components/tools/pdf/pdf-organize-workspace";
import { PdfWatermarkWorkspace } from "@/components/tools/pdf/pdf-watermark-workspace";
import { RemoveBgWorkspace } from "@/components/tools/remove-bg/remove-bg-workspace";
import { TransformWorkspace } from "@/components/tools/transform/transform-workspace";
import {
  generateSampleDocFile,
  type DocSampleKind,
} from "@/lib/doc-engine/sample-docs";
import {
  generateSampleFile,
  type SampleKind,
} from "@/lib/image-engine/sample-images";
import { createLoadedImageFromFile } from "@/lib/image-engine/transform";
import type { WorkspaceExportHandle } from "@/lib/image-engine/types";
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
  const workspaceRef = useRef<WorkspaceExportHandle>(null);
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

        // Images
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
    async (kind: SampleKind) => {
      const sampleFile = await generateSampleFile(kind);
      await handleSmartFiles([sampleFile]);
    },
    [handleSmartFiles]
  );

  const handleSelectDocSample = useCallback(
    async (kind: DocSampleKind) => {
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

  // Global clipboard paste support for images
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
            ref={workspaceRef}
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
            ref={workspaceRef}
            image={image}
            onUseInStudio={(blob, name) => handleUseInImageStudio(blob, name, "transform")}
            onExportingChange={setIsExporting}
            onNotify={showToast}
          />
        ) : null;
      case "enhance":
        return image ? (
          <EnhanceWorkspace
            ref={workspaceRef}
            image={image}
            onUseInStudio={(blob, name) => handleUseInImageStudio(blob, name, "transform")}
            onExportingChange={setIsExporting}
            onNotify={showToast}
          />
        ) : null;
      case "extras":
        return image ? (
          <ExtrasWorkspace
            ref={workspaceRef}
            image={image}
            onUseInStudio={(blob, name) => handleUseInImageStudio(blob, name, "transform")}
            onExportingChange={setIsExporting}
            onNotify={showToast}
          />
        ) : null;
      case "pdf-merge":
        return (
          <PdfMergeWorkspace
            ref={workspaceRef}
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
            ref={workspaceRef}
            file={pdfFiles[0]}
            onExportingChange={setIsExporting}
            onNotify={showToast}
          />
        ) : null;
      case "pdf-image":
        return (
          <PdfImageWorkspace
            ref={workspaceRef}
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
            ref={workspaceRef}
            file={pdfFiles[0]}
            onExportingChange={setIsExporting}
            onNotify={showToast}
          />
        ) : null;
      case "doc-convert": {
        const targetFile = docFile ?? pdfFiles[0];
        return targetFile ? (
          <DocConvertWorkspace
            ref={workspaceRef}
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
            ref={workspaceRef}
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
        onTriggerExport={() => workspaceRef.current?.triggerExport()}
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
