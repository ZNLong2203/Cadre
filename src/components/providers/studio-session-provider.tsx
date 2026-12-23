"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type MutableRefObject,
  type ReactNode,
} from "react";
import type { LoadedImage } from "@/lib/image-engine/types";

interface StudioSessionValue {
  image: LoadedImage | null;
  imageBatchFiles: File[];
  pdfFiles: File[];
  docFile: File | null;
  exportTriggerRef: MutableRefObject<(() => void) | null>;
  registerExport: (fn: (() => void) | null) => void;
  setActiveImage: (next: LoadedImage | null, batch?: File[]) => void;
  setImageBatchFiles: (files: File[]) => void;
  setPdfFiles: (files: File[] | ((prev: File[]) => File[])) => void;
  setDocFile: (file: File | null) => void;
  clearAll: () => void;
}

const StudioSessionContext = createContext<StudioSessionValue | null>(null);

export function StudioSessionProvider({ children }: { children: ReactNode }) {
  const [image, setImageState] = useState<LoadedImage | null>(null);
  const [imageBatchFiles, setImageBatchFiles] = useState<File[]>([]);
  const [pdfFiles, setPdfFiles] = useState<File[]>([]);
  const [docFile, setDocFile] = useState<File | null>(null);
  const currentUrlRef = useRef<string | null>(null);
  const exportTriggerRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    currentUrlRef.current = image?.objectUrl ?? null;
  }, [image]);

  useEffect(() => {
    return () => {
      if (currentUrlRef.current) {
        URL.revokeObjectURL(currentUrlRef.current);
      }
    };
  }, []);

  const registerExport = useCallback((fn: (() => void) | null) => {
    exportTriggerRef.current = fn;
  }, []);

  const setActiveImage = useCallback(
    (next: LoadedImage | null, batch?: File[]) => {
      setImageState((prev) => {
        if (prev?.objectUrl && prev.objectUrl !== next?.objectUrl) {
          URL.revokeObjectURL(prev.objectUrl);
        }
        return next;
      });
      if (batch !== undefined) {
        setImageBatchFiles(batch);
      } else if (!next) {
        setImageBatchFiles([]);
      }
    },
    []
  );

  const clearAll = useCallback(() => {
    setImageState((prev) => {
      if (prev?.objectUrl) {
        URL.revokeObjectURL(prev.objectUrl);
      }
      return null;
    });
    setImageBatchFiles([]);
    setPdfFiles([]);
    setDocFile(null);
  }, []);

  return (
    <StudioSessionContext.Provider
      value={{
        image,
        imageBatchFiles,
        pdfFiles,
        docFile,
        exportTriggerRef,
        registerExport,
        setActiveImage,
        setImageBatchFiles,
        setPdfFiles,
        setDocFile,
        clearAll,
      }}
    >
      {children}
    </StudioSessionContext.Provider>
  );
}

export function useStudioSession(): StudioSessionValue {
  const ctx = useContext(StudioSessionContext);
  if (!ctx) {
    throw new Error("useStudioSession must be used inside <StudioSessionProvider />");
  }
  return ctx;
}
