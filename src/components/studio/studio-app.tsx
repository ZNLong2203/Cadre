"use client";

import { useCallback, useEffect, useRef, useState, type ChangeEvent } from "react";
import { AlertCircle, CheckCircle2, Info } from "lucide-react";
import { useLocale } from "@/components/providers/locale-provider";
import { DropzoneStage } from "@/components/studio/dropzone-stage";
import { StudioHeader } from "@/components/studio/studio-header";
import { CompressWorkspace } from "@/components/tools/compress/compress-workspace";
import { EnhanceWorkspace } from "@/components/tools/enhance/enhance-workspace";
import { ExtrasWorkspace } from "@/components/tools/extras/extras-workspace";
import { RemoveBgWorkspace } from "@/components/tools/remove-bg/remove-bg-workspace";
import { TransformWorkspace } from "@/components/tools/transform/transform-workspace";
import {
  generateSampleFile,
  type SampleKind,
} from "@/lib/image-engine/sample-images";
import { createLoadedImageFromFile } from "@/lib/image-engine/transform";
import type {
  LoadedImage,
  ToolId,
  WorkspaceExportHandle,
} from "@/lib/image-engine/types";
import { cn } from "@/lib/utils/cn";

export type ToastTone = "default" | "success" | "error";

interface ToastState {
  id: number;
  message: string;
  tone: ToastTone;
}

export function StudioApp() {
  const { t } = useLocale();
  const [activeTool, setActiveTool] = useState<ToolId>("transform");
  const [image, setImage] = useState<LoadedImage | null>(null);
  const [batchFiles, setBatchFiles] = useState<File[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const workspaceRef = useRef<WorkspaceExportHandle>(null);
  const currentUrlRef = useRef<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    currentUrlRef.current = image?.objectUrl ?? null;
  }, [image]);

  useEffect(() => {
    return () => {
      if (currentUrlRef.current) {
        URL.revokeObjectURL(currentUrlRef.current);
      }
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const showToast = useCallback((message: string, tone: ToastTone = "success") => {
    const id = Date.now();
    setToast({ id, message, tone });
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, 2600);
  }, []);

  const loadFiles = useCallback(
    async (files: File[], switchToTool?: ToolId) => {
      const validFiles = files.filter((f) => f.type.startsWith("image/"));
      if (validFiles.length === 0) {
        setErrorMessage(t.dropzone.unsupportedFile);
        return;
      }
      setErrorMessage(null);
      try {
        const primary = validFiles[0];
        const nextLoaded = await createLoadedImageFromFile(primary);
        setImage((prev) => {
          if (prev?.objectUrl) {
            URL.revokeObjectURL(prev.objectUrl);
          }
          return nextLoaded;
        });
        setBatchFiles(validFiles.length > 1 ? validFiles : []);
        if (switchToTool) {
          setActiveTool(switchToTool);
        }
      } catch {
        setErrorMessage(t.dropzone.unsupportedFile);
      }
    },
    [t.dropzone.unsupportedFile]
  );

  const handleUseInStudio = useCallback(
    async (blob: Blob, filename: string, targetTool?: ToolId) => {
      const nextFile = new File([blob], filename, {
        type: blob.type || "image/png",
      });
      await loadFiles([nextFile], targetTool ?? "transform");
      showToast(t.toast.appliedToStudio, "success");
    },
    [loadFiles, showToast, t.toast.appliedToStudio]
  );

  const handleSelectSample = useCallback(
    async (kind: SampleKind) => {
      const sampleFile = await generateSampleFile(kind);
      await loadFiles([sampleFile]);
    },
    [loadFiles]
  );

  const handleFileInput = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length > 0) {
      void loadFiles(files);
    }
    e.target.value = "";
  };

  const handleGoHome = useCallback(() => {
    if (image) {
      setImage((prev) => {
        if (prev?.objectUrl) {
          URL.revokeObjectURL(prev.objectUrl);
        }
        return null;
      });
      setBatchFiles([]);
      setErrorMessage(null);
    } else {
      setActiveTool("transform");
    }
  }, [image]);

  // Global clipboard paste support (Ctrl/Cmd + V)
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            void loadFiles([file]);
            return;
          }
        }
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [loadFiles]);

  const openFilePicker = () => {
    fileInputRef.current?.click();
  };

  const renderWorkspace = () => {
    if (!image) {
      return (
        <DropzoneStage
          activeTool={activeTool}
          onFilesSelected={(files) => void loadFiles(files)}
          onSelectSample={handleSelectSample}
          onSelectTool={setActiveTool}
          onOpenPicker={openFilePicker}
          errorMessage={errorMessage}
        />
      );
    }

    switch (activeTool) {
      case "compress":
        return (
          <CompressWorkspace
            ref={workspaceRef}
            image={image}
            initialBatchFiles={batchFiles}
            onUseInStudio={handleUseInStudio}
            onExportingChange={setIsExporting}
            onNotify={showToast}
          />
        );
      case "remove-bg":
        return (
          <RemoveBgWorkspace
            ref={workspaceRef}
            image={image}
            onUseInStudio={handleUseInStudio}
            onExportingChange={setIsExporting}
            onNotify={showToast}
          />
        );
      case "enhance":
        return (
          <EnhanceWorkspace
            ref={workspaceRef}
            image={image}
            onUseInStudio={handleUseInStudio}
            onExportingChange={setIsExporting}
            onNotify={showToast}
          />
        );
      case "extras":
        return (
          <ExtrasWorkspace
            ref={workspaceRef}
            image={image}
            onUseInStudio={handleUseInStudio}
            onExportingChange={setIsExporting}
            onNotify={showToast}
          />
        );
      case "transform":
      default:
        return (
          <TransformWorkspace
            ref={workspaceRef}
            image={image}
            onUseInStudio={(blob, filename) =>
              handleUseInStudio(blob, filename, "transform")
            }
            onExportingChange={setIsExporting}
            onNotify={showToast}
          />
        );
    }
  };

  return (
    <div className="flex min-h-screen flex-col lg:h-screen lg:overflow-hidden">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple={activeTool === "compress"}
        onChange={handleFileInput}
        className="hidden"
      />

      <StudioHeader
        activeTool={activeTool}
        onSelectTool={setActiveTool}
        hasImage={image !== null}
        onGoHome={handleGoHome}
        onPickNewImage={openFilePicker}
        onTriggerExport={() => workspaceRef.current?.triggerExport()}
        isExporting={isExporting}
      />

      {renderWorkspace()}

      {/* Floating toast notification */}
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
