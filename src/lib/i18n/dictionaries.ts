import { zhDictionary } from "@/lib/i18n/zh";

export type Locale = "en" | "vi" | "zh";

export const SUPPORTED_LOCALES: Array<{ code: Locale; short: string; label: string }> = [
  { code: "en", short: "EN", label: "English" },
  { code: "vi", short: "VI", label: "Tiếng Việt" },
  { code: "zh", short: "中文", label: "简体中文" },
];

export interface Dictionary {
  brand: {
    name: string;
    tagline: string;
    localBadge: string;
    localTooltip: string;
  };
  common: {
    original: string;
    result: string;
    before: string;
    after: string;
    download: string;
    downloading: string;
    copy: string;
    copied: string;
    copyFailed: string;
    exportFailed: string;
    useInStudio: string;
    reset: string;
    format: string;
    quality: string;
    estimating: string;
    processing: string;
  };
  toast: {
    downloaded: string;
    zipDownloaded: string;
    copied: string;
    copyFailed: string;
    appliedToStudio: string;
    autoEnhanced: string;
    metadataStripped: string;
    aiDone: string;
    resetDone: string;
  };
  suites: {
    all: string;
    images: string;
    docs: string;
  };
  nav: {
    transform: string;
    compress: string;
    removeBg: string;
    enhance: string;
    extras: string;
    pdfMerge: string;
    pdfOrganize: string;
    pdfImage: string;
    pdfWatermark: string;
    docConvert: string;
    ready: string;
    home: string;
    backHome: string;
    replaceFile: string;
    exportBtn: string;
    toggleTheme: string;
    switchLang: string;
  };
  dropzone: {
    badge: string;
    title: string;
    subtitle: string;
    dropActive: string;
    selectBtn: string;
    selectBatchBtn: string;
    pasteHint: string;
    formatsHint: string;
    trySample: string;
    sampleLandscape: string;
    samplePortrait: string;
    samplePdf: string;
    sampleDocx: string;
    sampleCsv: string;
    unsupportedFile: string;
    roadmapTitle: string;
    roadmapSubtitle: string;
    steps: [string, string, string];
    toolHero: Record<
      | "transform"
      | "compress"
      | "removeBg"
      | "enhance"
      | "extras"
      | "pdfMerge"
      | "pdfOrganize"
      | "pdfImage"
      | "pdfWatermark"
      | "docConvert",
      { title: string; subtitle: string; cta: string; highlights: [string, string, string] }
    >;
  };
  roadmap: {
    transform: { title: string; desc: string };
    compress: { title: string; desc: string };
    removeBg: { title: string; desc: string };
    enhance: { title: string; desc: string };
    extras: { title: string; desc: string };
    pdfMerge: { title: string; desc: string };
    pdfOrganize: { title: string; desc: string };
    pdfImage: { title: string; desc: string };
    pdfWatermark: { title: string; desc: string };
    docConvert: { title: string; desc: string };
  };
  docs: {
    pages: string;
    pageLabel: string;
    selectedCount: string;
    addPdfs: string;
    addImages: string;
    mergeTitle: string;
    mergeBtn: string;
    merging: string;
    reverseOrder: string;
    openInOrganize: string;
    organizeTitle: string;
    rangePlaceholder: string;
    applyRange: string;
    selectAll: string;
    selectOdd: string;
    selectEven: string;
    clearSelection: string;
    saveOrganized: string;
    extractSelected: string;
    splitAllZip: string;
    rotateLeft: string;
    rotateRight: string;
    deletePage: string;
    moveUp: string;
    moveDown: string;
    moveLeft: string;
    moveRight: string;
    pdfToImgTab: string;
    imgToPdfTab: string;
    scaleLabel: string;
    exportPage: string;
    editInImageStudio: string;
    downloadAllZip: string;
    pageSize: string;
    orientation: string;
    portrait: string;
    landscape: string;
    marginLabel: string;
    createPdf: string;
    watermarkTitle: string;
    watermarkEnable: string;
    watermarkText: string;
    watermarkColor: string;
    watermarkSize: string;
    watermarkOpacity: string;
    watermarkAngle: string;
    watermarkTiled: string;
    pageNumbersTitle: string;
    pageNumbersEnable: string;
    position: string;
    formatStyle: string;
    applyStampBtn: string;
    convertTitle: string;
    sourceLabel: string;
    targetFormat: string;
    convertDownload: string;
    copyOutput: string;
    openDocxHint: string;
    noPdfLoaded: string;
    viewPreview: string;
    viewEdit: string;
    viewCode: string;
    viewPages: string;
    viewText: string;
    encryptedPdfError: string;
    aiCardTitle: string;
    aiReady: string;
    aiRunBtn: string;
    aiRunning: string;
    aiKeyPlaceholder: string;
    aiKeyHint: string;
    aiSuccess: string;
    aiFailed: string;
    aiMissingKey: string;
    scannedPdfDetected: string;
    ocrRunBtn: string;
    ocrRunning: string;
    ocrDone: string;
  };
  faq: {
    title: string;
    items: Array<{ question: string; answer: string }>;
  };
  footer: {
    openSourceNote: string;
    githubLink: string;
    mitLicense: string;
  };
  transform: {
    original: string;
    output: string;
    editMode: string;
    previewOutput: string;
    estimating: string;
    presetCleared: string;
    sections: {
      presets: string;
      resize: string;
      crop: string;
      rotate: string;
    };
    presets: {
      categories: {
        instagram: string;
        youtube: string;
        facebook: string;
        social: string;
        standard: string;
      };
      items: {
        igSquare: string;
        igPortrait: string;
        igStory: string;
        ytThumb: string;
        ytBanner: string;
        fbPost: string;
        fbCover: string;
        xPost: string;
        xHeader: string;
        liPost: string;
        liBanner: string;
        avatar: string;
        fhd: string;
        uhd4k: string;
      };
    };
    resize: {
      width: string;
      height: string;
      lockRatio: string;
      unlockRatio: string;
      quickScale: string;
      fitMode: string;
      fitCover: string;
      fitContain: string;
      fitStretch: string;
      fitCoverDesc: string;
      fitContainDesc: string;
      fitStretchDesc: string;
      padColor: string;
      transparent: string;
      resetSize: string;
    };
    crop: {
      enable: string;
      disable: string;
      aspectRatio: string;
      free: string;
      original: string;
      resetCrop: string;
      hint: string;
    };
    rotate: {
      rotateLeft: string;
      rotateRight: string;
      flipH: string;
      flipV: string;
      straighten: string;
      resetAngle: string;
      totalAngle: string;
    };
    dock: {
      undo: string;
      redo: string;
      cropToggle: string;
      zoomOut: string;
      zoomIn: string;
      zoomFit: string;
      resetAll: string;
    };
    export: {
      format: string;
      quality: string;
      losslessNote: string;
      jpegNote: string;
      estimatedSize: string;
      download: string;
      downloading: string;
      copy: string;
      copied: string;
      copyFailed: string;
      exportFailed: string;
    };
  };
  compress: {
    modeLabel: string;
    modeQuality: string;
    modeTarget: string;
    targetSize: string;
    targetHint: string;
    pngTargetNote: string;
    maxDimension: string;
    keepOriginal: string;
    batchQueue: string;
    addImages: string;
    totalSaved: string;
    itemsCount: string;
    downloadZip: string;
    buildingZip: string;
    removeItem: string;
    emptyQueue: string;
    jpegNote: string;
    pngNote: string;
    recompressAll: string;
    savedLabel: string;
    increasedLabel: string;
  };
  removeBg: {
    modeLabel: string;
    modeAi: string;
    modeSmartKey: string;
    aiModel: string;
    modelFast: string;
    modelQuality: string;
    modelHint: string;
    runAi: string;
    aiRunning: string;
    aiFailed: string;
    aiOfflineFallback: string;
    keyColor: string;
    eyedropper: string;
    eyedropperActive: string;
    tolerance: string;
    feather: string;
    contiguous: string;
    contiguousHint: string;
    backdrop: string;
    backdropTransparent: string;
    backdropSolid: string;
    backdropGradient: string;
    backdropImage: string;
    uploadBackdrop: string;
    dropShadow: string;
    refineBrush: string;
    brushOff: string;
    brushErase: string;
    brushRestore: string;
    brushSize: string;
    resetMask: string;
    undoBrush: string;
    clickToSample: string;
    noCutoutYet: string;
  };
  enhance: {
    autoEnhance: string;
    upscaleTitle: string;
    upscaleCapNote: string;
    presetsTitle: string;
    lightColorTitle: string;
    detailTitle: string;
    brightness: string;
    contrast: string;
    saturation: string;
    warmth: string;
    sharpness: string;
    denoise: string;
    vignette: string;
    viewCompare: string;
    viewSingle: string;
    presets: {
      none: string;
      vivid: string;
      warmFilm: string;
      nordic: string;
      bwCrisp: string;
      matte: string;
      dramatic: string;
      golden: string;
    };
  };
  extras: {
    tabs: {
      watermark: string;
      exif: string;
      mockup: string;
    };
    watermark: {
      typeLabel: string;
      typeText: string;
      typeLogo: string;
      textLabel: string;
      textPlaceholder: string;
      uploadLogo: string;
      changeLogo: string;
      fontSize: string;
      opacity: string;
      color: string;
      rotation: string;
      padding: string;
      layoutLabel: string;
      layoutSingle: string;
      layoutTile: string;
      positionLabel: string;
      tileGap: string;
    };
    exif: {
      title: string;
      subtitle: string;
      cleanTitle: string;
      cleanDesc: string;
      warningTitle: string;
      warningGps: string;
      warningMeta: string;
      strippedSuccess: string;
      stripAndDownload: string;
      stripAndUse: string;
      scanning: string;
      tagColumn: string;
      valueColumn: string;
      gpsDetected: string;
      noTags: string;
      categoryFile: string;
      categoryCamera: string;
      categoryLocation: string;
      categoryOther: string;
    };
    mockup: {
      backdrop: string;
      aspectRatio: string;
      ratioAuto: string;
      padding: string;
      radius: string;
      shadow: string;
      shadowNone: string;
      shadowSoft: string;
      shadowStrong: string;
      frameChrome: string;
      chromeNone: string;
      chromeDark: string;
      chromeLight: string;
      chromeGlass: string;
      windowTitle: string;
    };
  };
}

export const dictionaries: Record<Locale, Dictionary> = {
  en: {
    brand: {
      name: "Cadre",
      tagline: "Open-source browser image studio",
      localBadge: "100% Local",
      localTooltip: "All processing runs locally in your browser. Your images never leave your device.",
    },
    common: {
      original: "Original",
      result: "Result",
      before: "Before",
      after: "After",
      download: "Download",
      downloading: "Exporting...",
      copy: "Copy image to clipboard",
      copied: "Copied",
      copyFailed: "Clipboard image copy is not supported in this browser.",
      exportFailed: "Export failed. Try smaller dimensions or another format.",
      useInStudio: "Use in Studio",
      reset: "Reset",
      format: "Format",
      quality: "Quality",
      estimating: "Estimating...",
      processing: "Processing...",
    },
    toast: {
      downloaded: "Image downloaded",
      zipDownloaded: "ZIP archive downloaded",
      copied: "Copied image to clipboard",
      copyFailed: "Clipboard copy is not supported in this browser",
      appliedToStudio: "Applied to working image",
      autoEnhanced: "Auto enhance applied",
      metadataStripped: "Metadata stripped & verified clean",
      aiDone: "Background removed",
      resetDone: "Reset to original",
    },
    suites: {
      all: "All Tools",
      images: "Images",
      docs: "PDF & Docs",
    },
    nav: {
      transform: "Transform",
      compress: "Compress",
      removeBg: "Remove BG",
      enhance: "Enhance",
      extras: "Extras",
      pdfMerge: "Merge",
      pdfOrganize: "Organize",
      pdfImage: "PDF ↔ Img",
      pdfWatermark: "Stamp",
      docConvert: "Convert",
      ready: "Live",
      home: "Home",
      backHome: "Back to home",
      replaceFile: "New File",
      exportBtn: "Export",
      toggleTheme: "Toggle Light / Dark theme",
      switchLang: "Switch language",
    },
    dropzone: {
      badge: "Open Source · Zero Accounts · No Watermarks",
      title: "Fast, crisp image, PDF & document editing in your browser",
      subtitle:
        "Drop any image, PDF, Word (.docx), Markdown, HTML, CSV, or JSON file — Cadre automatically opens the right studio for you.",
      dropActive: "Drop your file(s) to open",
      selectBtn: "Choose a file",
      selectBatchBtn: "Choose files (batch supported)",
      pasteHint: "or press Ctrl/⌘ + V to paste an image",
      formatsHint: "Images (PNG, JPG, WebP, AVIF) · PDF · DOCX · MD · HTML · CSV · JSON",
      trySample: "Or try a sample:",
      sampleLandscape: "Landscape (1600×1066)",
      samplePortrait: "Portrait Poster (1200×1500)",
      samplePdf: "Sample PDF (3 pages)",
      sampleDocx: "Sample Word (.docx)",
      sampleCsv: "Sample CSV",
      unsupportedFile: "Unsupported file type. Please choose an image, PDF, DOCX, MD, HTML, CSV, or JSON file.",
      roadmapTitle: "10-in-1 File Studio",
      roadmapSubtitle: "Pick any tool below, then drop or choose a file to start.",
      steps: [
        "1. Drop any image, PDF, or document",
        "2. Switch freely between all 10 tools",
        "3. Export cleanly — no watermarks",
      ],
      toolHero: {
        transform: {
          title: "Resize, crop & rotate with pixel precision",
          subtitle:
            "Crop with 8 handles and aspect locks, apply Instagram/YouTube/X presets, straighten angles, and flip — all live in your browser.",
          cta: "Choose an image to transform",
          highlights: ["Social Presets", "8-Handle Crop", "Undo / Redo"],
        },
        compress: {
          title: "Shrink images & convert formats in batch",
          subtitle:
            "Drop one or multiple images to compress by quality or exact target KB, compare Before/After live, and download everything as a ZIP.",
          cta: "Choose images to compress",
          highlights: ["Target KB Mode", "Batch Queue", "Download ZIP"],
        },
        removeBg: {
          title: "Remove backgrounds & swap backdrops cleanly",
          subtitle:
            "Use in-browser AI cutout or instant Smart Color Key with eyedropper, edge-connected fill, refine brush, and drop shadows.",
          cta: "Choose an image to cut out",
          highlights: ["AI Auto Cutout", "Smart Color Key", "Refine Brush"],
        },
        enhance: {
          title: "Auto-enhance, upscale & color grade images",
          subtitle:
            "One-click histogram auto fix, 2×–4× detail upscaling, 8 curated presets, sharpening, denoise, and split Before/After comparison.",
          cta: "Choose an image to enhance",
          highlights: ["1-Click Auto Fix", "2×–4× Upscale", "8 Color Presets"],
        },
        extras: {
          title: "Watermark, strip EXIF & frame mockups",
          subtitle:
            "Add single or tiled watermarks, inspect & strip hidden GPS/camera metadata, and wrap screenshots in crisp macOS or glass frames.",
          cta: "Choose an image for extras",
          highlights: ["Text & Logo Marks", "EXIF/GPS Stripper", "macOS Mockups"],
        },
        pdfMerge: {
          title: "Merge multiple PDFs in seconds",
          subtitle:
            "Drop two or more PDF files, preview their cover pages, reorder or reverse sequence, and combine into one clean PDF.",
          cta: "Choose PDF files to merge",
          highlights: ["Live Thumbnails", "Drag / Reorder", "Instant Merge"],
        },
        pdfOrganize: {
          title: "Split, reorder, rotate & delete PDF pages",
          subtitle:
            "Select page ranges, rotate individual pages, remove unwanted pages, extract a subset, or split every page into a ZIP.",
          cta: "Choose a PDF to organize",
          highlights: ["Range Selector", "Per-Page Rotate", "Split to ZIP"],
        },
        pdfImage: {
          title: "Convert PDF ↔ Images cleanly",
          subtitle:
            "Render PDF pages to crisp PNG, JPEG, or WebP (send straight to Image Studio), or turn photo batches into A4/Letter PDFs.",
          cta: "Choose a PDF or images",
          highlights: ["High-DPI Export", "Images → PDF", "ZIP Download"],
        },
        pdfWatermark: {
          title: "Stamp watermarks & page numbers on PDFs",
          subtitle:
            "Add single or diagonal tiled Unicode watermarks and clean automatic page numbering with live preview.",
          cta: "Choose a PDF to stamp",
          highlights: ["Unicode / Vietnamese", "Tiled Watermark", "Page Numbers"],
        },
        docConvert: {
          title: "Convert Word, PDF, Markdown, HTML & CSV",
          subtitle:
            "Convert .docx ↔ PDF/HTML/Markdown/TXT, PDF → DOCX/MD/TXT, and CSV ↔ JSON seamlessly with live side-by-side preview.",
          cta: "Choose a document to convert",
          highlights: ["DOCX ↔ PDF / MD", "PDF → Word", "CSV ↔ JSON"],
        },
      },
    },
    roadmap: {
      transform: { title: "Resize, Crop & Rotate", desc: "Social presets, 8-handle crop, aspect lock, flip & straighten." },
      compress: { title: "Compress & Convert", desc: "Shrink WebP, AVIF, JPEG, PNG by quality or target KB, batch + ZIP." },
      removeBg: { title: "Remove Background", desc: "AI cutout & Smart Color Key with refine brush and backdrops." },
      enhance: { title: "Enhance & Upscale", desc: "1-click auto fix, 2×–4× upscale, color presets & Before/After." },
      extras: { title: "Watermark, EXIF & Mockups", desc: "Text/logo marks, strip EXIF/GPS, rounded macOS mockup frames." },
      pdfMerge: { title: "Merge PDF", desc: "Combine multiple PDFs with thumbnails, reorder & reverse." },
      pdfOrganize: { title: "Split & Organize PDF", desc: "Reorder, rotate, delete, extract ranges or split all to ZIP." },
      pdfImage: { title: "PDF ↔ Image", desc: "Render PDF pages to PNG/JPG/WebP or pack photos into PDF." },
      pdfWatermark: { title: "PDF Watermark & Pages", desc: "Unicode watermarks (single/tiled) & automatic page numbers." },
      docConvert: { title: "Convert Documents", desc: "DOCX, PDF, Markdown, HTML, TXT, CSV & JSON converter." },
    },
    docs: {
      pages: "pages",
      pageLabel: "Page",
      selectedCount: "selected",
      addPdfs: "Add PDFs",
      addImages: "Add Images",
      mergeTitle: "PDF Queue",
      mergeBtn: "Merge & Download PDF",
      merging: "Merging...",
      reverseOrder: "Reverse Order",
      openInOrganize: "Open in Organize",
      organizeTitle: "Page Tools",
      rangePlaceholder: "e.g. 1-3, 5",
      applyRange: "Select",
      selectAll: "All",
      selectOdd: "Odd",
      selectEven: "Even",
      clearSelection: "Clear",
      saveOrganized: "Save Organized PDF",
      extractSelected: "Extract Selected",
      splitAllZip: "Split All (.ZIP)",
      rotateLeft: "Rotate -90°",
      rotateRight: "Rotate +90°",
      deletePage: "Delete",
      moveUp: "Move up",
      moveDown: "Move down",
      moveLeft: "Move left",
      moveRight: "Move right",
      pdfToImgTab: "PDF → Images",
      imgToPdfTab: "Images → PDF",
      scaleLabel: "Resolution",
      exportPage: "Download",
      editInImageStudio: "Edit in Image Studio",
      downloadAllZip: "Download All (.ZIP)",
      pageSize: "Page Size",
      orientation: "Orientation",
      portrait: "Portrait",
      landscape: "Landscape",
      marginLabel: "Margin",
      createPdf: "Create & Download PDF",
      watermarkTitle: "Watermark",
      watermarkEnable: "Add text watermark",
      watermarkText: "Watermark Text",
      watermarkColor: "Color",
      watermarkSize: "Size",
      watermarkOpacity: "Opacity",
      watermarkAngle: "Angle",
      watermarkTiled: "Diagonal tiled pattern",
      pageNumbersTitle: "Page Numbers",
      pageNumbersEnable: "Add page numbers",
      position: "Position",
      formatStyle: "Format",
      applyStampBtn: "Apply & Download PDF",
      convertTitle: "Document Converter",
      sourceLabel: "Source",
      targetFormat: "Convert To",
      convertDownload: "Convert & Download",
      copyOutput: "Copy Text",
      openDocxHint: "Ready to convert to Word, PDF, Markdown, HTML, or Plain Text.",
      noPdfLoaded: "Drop or choose a PDF file to start.",
      viewPreview: "Preview",
      viewEdit: "Edit",
      viewCode: "Code",
      viewPages: "Pages",
      viewText: "Text",
      encryptedPdfError: "This PDF is password-protected. Please unlock it before editing.",
      aiCardTitle: "Smart AI Convert",
      aiReady: "Gemini 3.5 Flash-Lite Ready",
      aiRunBtn: "Reconstruct with AI",
      aiRunning: "Analyzing with Gemini AI...",
      aiKeyPlaceholder: "Gemini API key (session only)",
      aiKeyHint: "Used only for this request, never saved to disk.",
      aiSuccess: "Reconstructed accurately with Gemini AI",
      aiFailed: "AI conversion failed. Check your API key or try a smaller file.",
      aiMissingKey: "Enter a Gemini API key or configure GEMINI_API_KEY on the server.",
      scannedPdfDetected: "Scanned or image-only PDF detected — run OCR to extract editable text.",
      ocrRunBtn: "Offline OCR (VN/EN)",
      ocrRunning: "Running OCR...",
      ocrDone: "OCR completed",
    },
    faq: {
      title: "Frequently Asked Questions",
      items: [
        {
          question: "Are my images ever uploaded to a server?",
          answer:
            "No. Every tool in Cadre runs 100% client-side inside your browser using HTML5 Canvas, WebAssembly, and ONNX. Your photos never leave your device.",
        },
        {
          question: "Which image formats are supported?",
          answer:
            "Import PNG, JPEG, WebP, AVIF, GIF, and SVG files. Export cleanly as WebP, JPEG, PNG, or AVIF (when supported by your browser) with live size estimates.",
        },
        {
          question: "How does background removal work without an API key?",
          answer:
            "Choose AI Auto mode to run local ONNX/WASM segmentation directly in your browser, or switch to Smart Color Key for instant offline removal with eyedropper, feathering, and a manual refine brush.",
        },
        {
          question: "Can I compress multiple images at once?",
          answer:
            "Yes. Drop multiple images in the Compress tab to shrink them by quality or exact target KB, compare Before/After results, and download everything as a single ZIP archive.",
        },
      ],
    },
    footer: {
      openSourceNote: "Free & open-source browser image studio.",
      githubLink: "View on GitHub",
      mitLicense: "MIT License",
    },
    transform: {
      original: "Original",
      output: "Output",
      editMode: "Edit",
      previewOutput: "Preview",
      estimating: "Estimating...",
      presetCleared: "Preset cleared",
      sections: {
        presets: "Social Presets",
        resize: "Resize",
        crop: "Crop",
        rotate: "Rotate & Flip",
      },
      presets: {
        categories: {
          instagram: "Instagram",
          youtube: "YouTube",
          facebook: "Facebook",
          social: "X / LinkedIn",
          standard: "Standard",
        },
        items: {
          igSquare: "Square Post",
          igPortrait: "Portrait Post",
          igStory: "Story / Reel",
          ytThumb: "Thumbnail",
          ytBanner: "Channel Banner",
          fbPost: "Post / Link Share",
          fbCover: "Cover Photo",
          xPost: "X · Post",
          xHeader: "X · Header",
          liPost: "LinkedIn · Post",
          liBanner: "LinkedIn · Banner",
          avatar: "Square Avatar",
          fhd: "Full HD 1080p",
          uhd4k: "4K Ultra HD",
        },
      },
      resize: {
        width: "Width",
        height: "Height",
        lockRatio: "Aspect ratio locked",
        unlockRatio: "Aspect ratio unlocked",
        quickScale: "Quick Scale",
        fitMode: "Fit Mode",
        fitCover: "Cover",
        fitContain: "Contain",
        fitStretch: "Stretch",
        fitCoverDesc: "Crop evenly to fill target dimensions",
        fitContainDesc: "Fit entire image with padding",
        fitStretchDesc: "Stretch directly to target dimensions",
        padColor: "Pad Color",
        transparent: "Transparent",
        resetSize: "Reset",
      },
      crop: {
        enable: "Enable Crop",
        disable: "Disable Crop",
        aspectRatio: "Aspect Ratio",
        free: "Free",
        original: "Original",
        resetCrop: "Reset Crop",
        hint: "Drag the 8 handles to resize or drag inside the frame to reposition your crop.",
      },
      rotate: {
        rotateLeft: "Rotate -90°",
        rotateRight: "Rotate +90°",
        flipH: "Flip H",
        flipV: "Flip V",
        straighten: "Straighten",
        resetAngle: "0°",
        totalAngle: "Total",
      },
      dock: {
        undo: "Undo (⌘/Ctrl+Z)",
        redo: "Redo (⌘/Ctrl+⇧+Z)",
        cropToggle: "Toggle Crop",
        zoomOut: "Zoom out",
        zoomIn: "Zoom in",
        zoomFit: "Fit to view",
        resetAll: "Reset all",
      },
      export: {
        format: "Format",
        quality: "Quality",
        losslessNote: "PNG is lossless and preserves transparency.",
        jpegNote: "JPEG has no alpha channel — transparent areas fill white.",
        estimatedSize: "Estimated size",
        download: "Download Image",
        downloading: "Exporting...",
        copy: "Copy image to clipboard",
        copied: "Copied",
        copyFailed: "Clipboard image copy is not supported in this browser.",
        exportFailed: "Export failed. Try smaller dimensions or another format.",
      },
    },
    compress: {
      modeLabel: "Compression Mode",
      modeQuality: "Quality",
      modeTarget: "Target KB",
      targetSize: "Max File Size (KB)",
      targetHint: "Automatically searches the best quality to fit under your target.",
      pngTargetNote: "PNG is lossless. Switch to WebP or JPEG to hit a strict target KB.",
      maxDimension: "Max Edge Length",
      keepOriginal: "Original",
      batchQueue: "Batch Queue",
      addImages: "Add Images",
      totalSaved: "Total Saved",
      itemsCount: "images",
      downloadZip: "Download All (.ZIP)",
      buildingZip: "Packing ZIP...",
      removeItem: "Remove",
      emptyQueue: "Add one or more images to compress and convert.",
      jpegNote: "Transparent areas will be flattened onto white for JPEG.",
      pngNote: "PNG compresses losslessly and keeps transparency.",
      recompressAll: "Re-compress",
      savedLabel: "Saved",
      increasedLabel: "Larger",
    },
    removeBg: {
      modeLabel: "Removal Method",
      modeAi: "AI Auto",
      modeSmartKey: "Smart Color Key",
      aiModel: "AI Model",
      modelFast: "Fast (Quint8)",
      modelQuality: "High Quality (FP16)",
      modelHint: "Runs locally via WebAssembly/ONNX. The model downloads once and caches in your browser.",
      runAi: "Remove Background (AI)",
      aiRunning: "Running AI cutout...",
      aiFailed: "AI model could not be loaded (network or browser limitation).",
      aiOfflineFallback: "Tip: Switch to Smart Color Key above for instant 100% offline removal.",
      keyColor: "Background Color",
      eyedropper: "Pick Color",
      eyedropperActive: "Click image to pick",
      tolerance: "Tolerance",
      feather: "Edge Feather",
      contiguous: "Edge-connected only",
      contiguousHint: "Prevents removing matching colors inside the main subject.",
      backdrop: "Backdrop",
      backdropTransparent: "Transparent",
      backdropSolid: "Solid",
      backdropGradient: "Gradient",
      backdropImage: "Image",
      uploadBackdrop: "Upload backdrop image",
      dropShadow: "Soft drop shadow",
      refineBrush: "Refine Brush",
      brushOff: "Off",
      brushErase: "Erase",
      brushRestore: "Restore",
      brushSize: "Brush Size",
      resetMask: "Reset Mask",
      undoBrush: "Undo Stroke",
      clickToSample: "Click anywhere on the preview image to sample the background color.",
      noCutoutYet: "Click 'Remove Background (AI)' or switch to Smart Color Key to cut out.",
    },
    enhance: {
      autoEnhance: "Auto Enhance",
      upscaleTitle: "Detail Upscale",
      upscaleCapNote: "Output capped safely at 4096px max edge for smooth browser performance.",
      presetsTitle: "Color Presets",
      lightColorTitle: "Light & Color",
      detailTitle: "Detail & Finish",
      brightness: "Brightness",
      contrast: "Contrast",
      saturation: "Saturation",
      warmth: "Warmth",
      sharpness: "Sharpness",
      denoise: "Denoise",
      vignette: "Vignette",
      viewCompare: "Split Compare",
      viewSingle: "Single View",
      presets: {
        none: "Original",
        vivid: "Vivid",
        warmFilm: "Warm Film",
        nordic: "Nordic",
        bwCrisp: "B&W Crisp",
        matte: "Matte",
        dramatic: "Dramatic",
        golden: "Golden",
      },
    },
    extras: {
      tabs: {
        watermark: "Watermark",
        exif: "EXIF Privacy",
        mockup: "Mockup Frame",
      },
      watermark: {
        typeLabel: "Watermark Type",
        typeText: "Text",
        typeLogo: "Logo Image",
        textLabel: "Text",
        textPlaceholder: "© Your Name",
        uploadLogo: "Upload Logo",
        changeLogo: "Change Logo",
        fontSize: "Size",
        opacity: "Opacity",
        color: "Color",
        rotation: "Angle",
        padding: "Margin",
        layoutLabel: "Layout",
        layoutSingle: "Single",
        layoutTile: "Tiled",
        positionLabel: "Anchor Position",
        tileGap: "Tile Spacing",
      },
      exif: {
        title: "Metadata & Privacy Inspector",
        subtitle: "Scan embedded camera, software, and GPS tags completely offline.",
        cleanTitle: "No sensitive EXIF metadata found",
        cleanDesc: "This file does not contain GPS coordinates or camera identifiers.",
        warningTitle: "Embedded metadata detected",
        warningGps: "GPS location data found! Strip metadata before sharing publicly.",
        warningMeta: "Camera or software tags found inside this image.",
        strippedSuccess: "All metadata stripped — verified 0 embedded tags.",
        stripAndDownload: "Strip Metadata & Download",
        stripAndUse: "Strip & Use in Studio",
        scanning: "Inspecting file bytes...",
        tagColumn: "Tag",
        valueColumn: "Value",
        gpsDetected: "GPS Coordinates",
        noTags: "No metadata tags detected.",
        categoryFile: "File Info",
        categoryCamera: "Camera / Device",
        categoryLocation: "Location (GPS)",
        categoryOther: "Other Tags",
      },
      mockup: {
        backdrop: "Backdrop",
        aspectRatio: "Canvas Ratio",
        ratioAuto: "Auto",
        padding: "Padding",
        radius: "Corner Radius",
        shadow: "Shadow",
        shadowNone: "None",
        shadowSoft: "Soft",
        shadowStrong: "Deep",
        frameChrome: "Window Frame",
        chromeNone: "None",
        chromeDark: "macOS Dark",
        chromeLight: "macOS Light",
        chromeGlass: "Glass",
        windowTitle: "Window Label",
      },
    },
  },
  vi: {
    brand: {
      name: "Cadre",
      tagline: "Studio xử lý ảnh mã nguồn mở ngay trên trình duyệt",
      localBadge: "100% Local",
      localTooltip: "Mọi thao tác xử lý chạy trực tiếp trên trình duyệt. Ảnh không bao giờ rời khỏi máy của bạn.",
    },
    common: {
      original: "Gốc",
      result: "Kết quả",
      before: "Trước",
      after: "Sau",
      download: "Tải xuống",
      downloading: "Đang xuất...",
      copy: "Sao chép ảnh vào clipboard",
      copied: "Đã sao chép",
      copyFailed: "Trình duyệt không hỗ trợ sao chép ảnh trực tiếp.",
      exportFailed: "Không thể xuất ảnh. Vui lòng thử lại với kích cỡ nhỏ hơn.",
      useInStudio: "Dùng tiếp trong Studio",
      reset: "Đặt lại",
      format: "Định dạng",
      quality: "Chất lượng",
      estimating: "Đang tính...",
      processing: "Đang xử lý...",
    },
    toast: {
      downloaded: "Đã tải ảnh xuống",
      zipDownloaded: "Đã tải tệp ZIP",
      copied: "Đã sao chép ảnh vào clipboard",
      copyFailed: "Trình duyệt không hỗ trợ sao chép ảnh",
      appliedToStudio: "Đã áp dụng vào ảnh đang chỉnh",
      autoEnhanced: "Đã áp dụng Tự động đẹp",
      metadataStripped: "Đã xoá sạch metadata (0 thẻ)",
      aiDone: "Đã xoá phông nền AI",
      resetDone: "Đã đặt lại về ảnh gốc",
    },
    suites: {
      all: "Tất cả",
      images: "Ảnh",
      docs: "PDF & Docs",
    },
    nav: {
      transform: "Biến đổi",
      compress: "Nén ảnh",
      removeBg: "Xoá nền",
      enhance: "Nâng chất lượng",
      extras: "Tiện ích",
      pdfMerge: "Gộp PDF",
      pdfOrganize: "Sắp xếp",
      pdfImage: "PDF ↔ Ảnh",
      pdfWatermark: "Đóng dấu",
      docConvert: "Chuyển đổi",
      ready: "Sẵn sàng",
      home: "Trang chủ",
      backHome: "Về trang chủ",
      replaceFile: "Đổi tệp",
      exportBtn: "Xuất tệp",
      toggleTheme: "Đổi giao diện Sáng / Tối",
      switchLang: "Chuyển ngôn ngữ",
    },
    dropzone: {
      badge: "Mã nguồn mở · Không watermark · Miễn phí",
      title: "Chỉnh sửa ảnh, PDF & tài liệu nhanh gọn ngay trên trình duyệt",
      subtitle:
        "Thả bất kỳ ảnh, PDF, Word (.docx), Markdown, HTML, CSV hay JSON nào — Cadre sẽ tự động mở đúng công cụ cho bạn.",
      dropActive: "Thả tệp vào đây để mở",
      selectBtn: "Chọn tệp từ máy",
      selectBatchBtn: "Chọn nhiều tệp",
      pasteHint: "hoặc nhấn Ctrl/⌘ + V để dán ảnh",
      formatsHint: "Ảnh (PNG, JPG, WebP, AVIF) · PDF · DOCX · MD · HTML · CSV · JSON",
      trySample: "Hoặc thử tệp mẫu:",
      sampleLandscape: "Phong cảnh (1600×1066)",
      samplePortrait: "Poster dọc (1200×1500)",
      samplePdf: "PDF mẫu (3 trang)",
      sampleDocx: "Word mẫu (.docx)",
      sampleCsv: "CSV mẫu",
      unsupportedFile: "Định dạng chưa hỗ trợ. Vui lòng chọn ảnh, PDF, DOCX, MD, HTML, CSV hoặc JSON.",
      roadmapTitle: "Bộ công cụ 10 trong 1",
      roadmapSubtitle: "Chọn một công cụ bên dưới rồi thả hoặc chọn tệp để bắt đầu.",
      steps: [
        "1. Thả ảnh, PDF hoặc tài liệu",
        "2. Chuyển tự do giữa cả 10 công cụ",
        "3. Xuất tệp sạch — không watermark",
      ],
      toolHero: {
        transform: {
          title: "Sửa kích cỡ, cắt khung & xoay ảnh chuẩn xác",
          subtitle:
            "Kéo thả 8 điểm neo, khoá tỉ lệ, chọn preset Instagram/YouTube/X, căn thẳng góc nghiêng và lật ảnh trực tiếp.",
          cta: "Chọn ảnh để biến đổi",
          highlights: ["Preset mạng xã hội", "Cắt 8 điểm neo", "Hoàn tác / Làm lại"],
        },
        compress: {
          title: "Nén ảnh hàng loạt & chuyển đổi định dạng",
          subtitle:
            "Thả một hoặc nhiều ảnh để nén theo % chất lượng hoặc mức KB mục tiêu, so sánh Trước/Sau và tải tất cả thành 1 tệp ZIP.",
          cta: "Chọn ảnh để nén",
          highlights: ["Giới hạn KB", "Nén hàng loạt", "Tải tệp ZIP"],
        },
        removeBg: {
          title: "Xoá phông nền & đổi nền chuyên nghiệp",
          subtitle:
            "Tách nền AI tự động hoặc tách màu nhanh kèm ống hút màu, cọ chỉnh viền Erase/Restore và đổ bóng mềm.",
          cta: "Chọn ảnh để xoá nền",
          highlights: ["AI tách nền", "Tách màu nhanh", "Cọ chỉnh viền"],
        },
        enhance: {
          title: "Tự động đẹp, upscale & chỉnh màu ảnh",
          subtitle:
            "Cân chỉnh histogram 1 chạm, nâng độ phân giải 2×–4×, 8 bộ lọc màu, tăng nét, khử nhiễu và so sánh Trước/Sau.",
          cta: "Chọn ảnh để nâng chất lượng",
          highlights: ["Auto 1 chạm", "Upscale 2×–4×", "8 Bộ lọc màu"],
        },
        extras: {
          title: "Watermark, xoá EXIF & tạo khung Mockup",
          subtitle:
            "Đóng dấu chữ/logo lặp chéo hoặc 9 góc, kiểm tra & xoá toạ độ GPS/metadata, đóng khung macOS hoặc kính mờ.",
          cta: "Chọn ảnh cho tiện ích",
          highlights: ["Đóng dấu Chữ/Logo", "Xoá EXIF/GPS", "Khung macOS"],
        },
        pdfMerge: {
          title: "Gộp nhiều file PDF nhanh chóng",
          subtitle:
            "Thả nhiều tệp PDF, xem trước trang bìa, đổi thứ tự hoặc đảo ngược và gộp thành một tệp duy nhất.",
          cta: "Chọn các tệp PDF để gộp",
          highlights: ["Xem trước bìa", "Sắp xếp thứ tự", "Gộp tức thì"],
        },
        pdfOrganize: {
          title: "Tách, sắp xếp, xoay & xoá trang PDF",
          subtitle:
            "Chọn khoảng trang nhanh, xoay từng trang, xoá trang thừa, trích xuất hoặc tách toàn bộ thành file ZIP.",
          cta: "Chọn tệp PDF để sắp xếp",
          highlights: ["Chọn dải trang", "Xoay từng trang", "Tách ra ZIP"],
        },
        pdfImage: {
          title: "Chuyển đổi PDF ↔ Ảnh sắc nét",
          subtitle:
            "Xuất trang PDF sang PNG, JPEG, WebP (gửi thẳng sang Image Studio), hoặc gộp nhiều ảnh thành file PDF A4/Letter.",
          cta: "Chọn PDF hoặc nhiều ảnh",
          highlights: ["Độ nét cao", "Ảnh → PDF", "Tải ZIP"],
        },
        pdfWatermark: {
          title: "Đóng dấu Watermark & đánh số trang PDF",
          subtitle:
            "Thêm chữ watermark tiếng Việt Unicode (một vị trí hoặc lặp chéo) và số trang tự động có xem trước trực tiếp.",
          cta: "Chọn PDF để đóng dấu",
          highlights: ["Hỗ trợ Tiếng Việt", "Lặp chéo", "Đánh số trang"],
        },
        docConvert: {
          title: "Chuyển đổi Word, PDF, Markdown, HTML & CSV",
          subtitle:
            "Chuyển .docx ↔ PDF/HTML/Markdown/TXT, PDF → DOCX/MD/TXT và CSV ↔ JSON với khung xem trước song song.",
          cta: "Chọn tài liệu để chuyển đổi",
          highlights: ["DOCX ↔ PDF / MD", "PDF → Word", "CSV ↔ JSON"],
        },
      },
    },
    roadmap: {
      transform: { title: "Cắt, Sửa kích cỡ & Xoay", desc: "Preset mạng xã hội, kéo thả 8 góc, khoá tỉ lệ, lật & căn thẳng." },
      compress: { title: "Nén & Chuyển định dạng", desc: "Giảm dung lượng WebP, AVIF, JPEG, PNG theo % hoặc KB, nén hàng loạt + ZIP." },
      removeBg: { title: "Xoá phông nền AI", desc: "Tách nền AI hoặc tách màu nhanh, cọ chỉnh viền & đổi nền." },
      enhance: { title: "Tăng chất lượng & Màu", desc: "Tự động cân chỉnh, upscale 2×–4×, bộ lọc màu & Trước / Sau." },
      extras: { title: "Watermark, EXIF & Mockup", desc: "Đóng dấu bản quyền, xoá metadata/GPS, khung mockup macOS." },
      pdfMerge: { title: "Gộp PDF", desc: "Ghép nhiều file PDF kèm ảnh bìa, đổi thứ tự & đảo chiều." },
      pdfOrganize: { title: "Tách & Sắp xếp PDF", desc: "Đảo trang, xoay, xoá, trích xuất hoặc tách ra tệp ZIP." },
      pdfImage: { title: "PDF ↔ Ảnh", desc: "Chuyển trang PDF sang PNG/JPG/WebP hoặc gộp ảnh thành PDF." },
      pdfWatermark: { title: "Đóng dấu & Số trang PDF", desc: "Watermark Unicode lặp chéo & đánh số trang tự động." },
      docConvert: { title: "Chuyển đổi Tài liệu", desc: "Chuyển DOCX, PDF, Markdown, HTML, TXT, CSV & JSON." },
    },
    docs: {
      pages: "trang",
      pageLabel: "Trang",
      selectedCount: "đã chọn",
      addPdfs: "Thêm PDF",
      addImages: "Thêm ảnh",
      mergeTitle: "Danh sách PDF",
      mergeBtn: "Gộp & Tải PDF",
      merging: "Đang gộp...",
      reverseOrder: "Đảo thứ tự",
      openInOrganize: "Mở sang Sắp xếp",
      organizeTitle: "Công cụ trang",
      rangePlaceholder: "VD: 1-3, 5",
      applyRange: "Chọn",
      selectAll: "Tất cả",
      selectOdd: "Trang lẻ",
      selectEven: "Trang chẵn",
      clearSelection: "Bỏ chọn",
      saveOrganized: "Lưu PDF đã sắp xếp",
      extractSelected: "Trích xuất trang chọn",
      splitAllZip: "Tách tất cả (.ZIP)",
      rotateLeft: "Xoay -90°",
      rotateRight: "Xoay +90°",
      deletePage: "Xoá",
      moveUp: "Lên",
      moveDown: "Xuống",
      moveLeft: "Chuyển sang trái",
      moveRight: "Chuyển sang phải",
      pdfToImgTab: "PDF → Ảnh",
      imgToPdfTab: "Ảnh → PDF",
      scaleLabel: "Độ phân giải",
      exportPage: "Tải trang",
      editInImageStudio: "Sửa trong Image Studio",
      downloadAllZip: "Tải tất cả (.ZIP)",
      pageSize: "Khổ giấy",
      orientation: "Hướng giấy",
      portrait: "Dọc",
      landscape: "Ngang",
      marginLabel: "Lề",
      createPdf: "Tạo & Tải PDF",
      watermarkTitle: "Watermark",
      watermarkEnable: "Thêm chữ watermark",
      watermarkText: "Nội dung watermark",
      watermarkColor: "Màu chữ",
      watermarkSize: "Cỡ chữ",
      watermarkOpacity: "Độ mờ",
      watermarkAngle: "Góc xoay",
      watermarkTiled: "Lặp chéo toàn trang",
      pageNumbersTitle: "Số trang",
      pageNumbersEnable: "Đánh số trang tự động",
      position: "Vị trí",
      formatStyle: "Kiểu hiển thị",
      applyStampBtn: "Áp dụng & Tải PDF",
      convertTitle: "Chuyển đổi tài liệu",
      sourceLabel: "Tệp nguồn",
      targetFormat: "Chuyển sang",
      convertDownload: "Chuyển đổi & Tải xuống",
      copyOutput: "Sao chép chữ",
      openDocxHint: "Sẵn sàng chuyển sang Word, PDF, Markdown, HTML hoặc Văn bản thuần.",
      noPdfLoaded: "Thả hoặc chọn một tệp PDF để bắt đầu.",
      viewPreview: "Xem trước",
      viewEdit: "Chỉnh sửa",
      viewCode: "Mã nguồn",
      viewPages: "Trang",
      viewText: "Văn bản",
      encryptedPdfError: "Tệp PDF này có mật khẩu bảo vệ. Vui lòng mở khoá trước khi chỉnh sửa.",
      aiCardTitle: "Chuyển đổi AI thông minh",
      aiReady: "Gemini 3.5 Flash-Lite sẵn sàng",
      aiRunBtn: "Tái dựng bằng AI",
      aiRunning: "Đang phân tích bằng Gemini AI...",
      aiKeyPlaceholder: "Gemini API key (chỉ phiên này)",
      aiKeyHint: "Chỉ gửi kèm yêu cầu hiện tại, không lưu lại.",
      aiSuccess: "Đã tái dựng chuẩn xác bằng Gemini AI",
      aiFailed: "Lỗi AI convert. Kiểm tra lại API key hoặc thử file nhỏ hơn.",
      aiMissingKey: "Vui lòng nhập Gemini API key hoặc cấu hình GEMINI_API_KEY trên máy chủ.",
      scannedPdfDetected: "Phát hiện PDF scan / ảnh — chạy OCR để trích xuất văn bản chỉnh sửa được.",
      ocrRunBtn: "OCR ngoại tuyến (VI/EN)",
      ocrRunning: "Đang chạy OCR...",
      ocrDone: "Đã hoàn tất OCR",
    },
    faq: {
      title: "Câu hỏi thường gặp",
      items: [
        {
          question: "Ảnh của tôi có bị gửi lên máy chủ không?",
          answer:
            "Không. Mọi công cụ của Cadre đều chạy 100% trực tiếp trên trình duyệt bằng HTML5 Canvas, WebAssembly và ONNX. Ảnh không bao giờ rời khỏi thiết bị của bạn.",
        },
        {
          question: "Cadre hỗ trợ những định dạng ảnh nào?",
          answer:
            "Nhập ảnh PNG, JPEG, WebP, AVIF, GIF và SVG. Xuất nhanh sang WebP, JPEG, PNG hoặc AVIF (nếu trình duyệt hỗ trợ) kèm ước tính dung lượng trực tiếp.",
        },
        {
          question: "Xoá phông nền hoạt động thế nào mà không cần API key?",
          answer:
            "Bạn có thể chạy mô hình AI ONNX/WASM cục bộ ngay trong trình duyệt, hoặc dùng chế độ Tách màu nhanh offline kèm ống hút màu, làm mềm viền và cọ tinh chỉnh thủ công.",
        },
        {
          question: "Có thể nén nhiều ảnh cùng lúc không?",
          answer:
            "Có. Thả nhiều ảnh vào tab Nén ảnh để giảm theo % chất lượng hoặc mức KB mục tiêu, so sánh Trước/Sau và tải về tất cả trong một tệp ZIP.",
        },
      ],
    },
    footer: {
      openSourceNote: "Studio xử lý ảnh mã nguồn mở miễn phí trên trình duyệt.",
      githubLink: "Xem trên GitHub",
      mitLicense: "Giấy phép MIT",
    },
    transform: {
      original: "Gốc",
      output: "Đầu ra",
      editMode: "Chỉnh sửa",
      previewOutput: "Xem đầu ra",
      estimating: "Đang tính...",
      presetCleared: "Đã bỏ chọn preset",
      sections: {
        presets: "Preset mạng xã hội",
        resize: "Kích cỡ (Resize)",
        crop: "Cắt ảnh (Crop)",
        rotate: "Xoay & Lật",
      },
      presets: {
        categories: {
          instagram: "Instagram",
          youtube: "YouTube",
          facebook: "Facebook",
          social: "X / LinkedIn",
          standard: "Chuẩn",
        },
        items: {
          igSquare: "Bài đăng vuông",
          igPortrait: "Bài đăng dọc",
          igStory: "Story / Reel",
          ytThumb: "Thumbnail",
          ytBanner: "Banner kênh",
          fbPost: "Bài đăng / Chia sẻ",
          fbCover: "Ảnh bìa",
          xPost: "X · Bài đăng",
          xHeader: "X · Header",
          liPost: "LinkedIn · Bài đăng",
          liBanner: "LinkedIn · Banner",
          avatar: "Avatar vuông",
          fhd: "Full HD 1080p",
          uhd4k: "4K Ultra HD",
        },
      },
      resize: {
        width: "Rộng",
        height: "Cao",
        lockRatio: "Đang khoá tỉ lệ khung hình",
        unlockRatio: "Đang mở khoá tỉ lệ khung hình",
        quickScale: "Tỉ lệ nhanh",
        fitMode: "Chế độ khớp khung",
        fitCover: "Phủ kín",
        fitContain: "Vừa khung",
        fitStretch: "Kéo giãn",
        fitCoverDesc: "Cắt đều để lấp đầy kích thước đích",
        fitContainDesc: "Giữ trọn ảnh và thêm nền đệm",
        fitStretchDesc: "Ép vừa đúng kích thước đích",
        padColor: "Màu nền đệm",
        transparent: "Trong suốt",
        resetSize: "Về gốc",
      },
      crop: {
        enable: "Bật cắt",
        disable: "Tắt cắt",
        aspectRatio: "Tỉ lệ cắt",
        free: "Tự do",
        original: "Ảnh gốc",
        resetCrop: "Đặt lại vùng cắt",
        hint: "Kéo 8 điểm neo để đổi kích cỡ hoặc kéo bên trong khung để di chuyển vùng cắt.",
      },
      rotate: {
        rotateLeft: "Xoay -90°",
        rotateRight: "Xoay +90°",
        flipH: "Lật ngang",
        flipV: "Lật dọc",
        straighten: "Căn thẳng",
        resetAngle: "Về 0°",
        totalAngle: "Tổng góc",
      },
      dock: {
        undo: "Hoàn tác (⌘/Ctrl+Z)",
        redo: "Làm lại (⌘/Ctrl+⇧+Z)",
        cropToggle: "Bật/Tắt cắt ảnh",
        zoomOut: "Thu nhỏ",
        zoomIn: "Phóng to",
        zoomFit: "Vừa màn hình",
        resetAll: "Đặt lại tất cả",
      },
      export: {
        format: "Định dạng",
        quality: "Chất lượng",
        losslessNote: "PNG không mất dữ liệu (hỗ trợ nền trong suốt).",
        jpegNote: "JPEG không hỗ trợ trong suốt — nền trống sẽ đổ màu trắng.",
        estimatedSize: "Dung lượng ước tính",
        download: "Tải ảnh xuống",
        downloading: "Đang xuất...",
        copy: "Sao chép ảnh vào clipboard",
        copied: "Đã sao chép",
        copyFailed: "Trình duyệt không hỗ trợ sao chép ảnh trực tiếp.",
        exportFailed: "Không thể xuất ảnh. Vui lòng thử lại với kích cỡ nhỏ hơn.",
      },
    },
    compress: {
      modeLabel: "Chế độ nén",
      modeQuality: "Chất lượng",
      modeTarget: "Mục tiêu KB",
      targetSize: "Dung lượng tối đa (KB)",
      targetHint: "Tự động tìm mức chất lượng cao nhất nằm dưới dung lượng mục tiêu.",
      pngTargetNote: "PNG nén không mất dữ liệu. Hãy chọn WebP hoặc JPEG để giới hạn KB.",
      maxDimension: "Giới hạn cạnh dài",
      keepOriginal: "Giữ gốc",
      batchQueue: "Hàng đợi nén",
      addImages: "Thêm ảnh",
      totalSaved: "Tổng tiết kiệm",
      itemsCount: "ảnh",
      downloadZip: "Tải tất cả (.ZIP)",
      buildingZip: "Đang nén ZIP...",
      removeItem: "Xoá",
      emptyQueue: "Thêm một hoặc nhiều ảnh để nén và chuyển đổi định dạng.",
      jpegNote: "Vùng trong suốt sẽ đổ nền trắng khi chuyển sang JPEG.",
      pngNote: "PNG nén không mất dữ liệu và giữ nguyên độ trong suốt.",
      recompressAll: "Nén lại",
      savedLabel: "Giảm",
      increasedLabel: "Tăng",
    },
    removeBg: {
      modeLabel: "Phương thức tách nền",
      modeAi: "AI Tự động",
      modeSmartKey: "Tách màu nhanh",
      aiModel: "Mô hình AI",
      modelFast: "Nhanh (Quint8)",
      modelQuality: "Chất lượng cao (FP16)",
      modelHint: "Chạy cục bộ bằng WebAssembly/ONNX. Mô hình tải 1 lần và cache ngay trên trình duyệt.",
      runAi: "Xoá phông nền (AI)",
      aiRunning: "Đang tách nền AI...",
      aiFailed: "Không thể tải mô hình AI (do kết nối mạng hoặc giới hạn trình duyệt).",
      aiOfflineFallback: "Mẹo: Chuyển sang 'Tách màu nhanh' để xoá nền tức thì 100% offline.",
      keyColor: "Màu nền cần xoá",
      eyedropper: "Chấm màu",
      eyedropperActive: "Nhấn vào ảnh để lấy màu",
      tolerance: "Độ dung sai",
      feather: "Làm mềm viền",
      contiguous: "Chỉ vùng liên thông từ cạnh",
      contiguousHint: "Tránh xoá nhầm các chi tiết trùng màu nằm bên trong chủ thể.",
      backdrop: "Nền thay thế",
      backdropTransparent: "Trong suốt",
      backdropSolid: "Màu đơn",
      backdropGradient: "Gradient",
      backdropImage: "Ảnh nền",
      uploadBackdrop: "Tải ảnh nền lên",
      dropShadow: "Đổ bóng mềm chủ thể",
      refineBrush: "Cọ tinh chỉnh viền",
      brushOff: "Tắt",
      brushErase: "Xoá",
      brushRestore: "Khôi phục",
      brushSize: "Cỡ cọ",
      resetMask: "Đặt lại mặt nạ",
      undoBrush: "Hoàn tác nét",
      clickToSample: "Nhấn vào bất kỳ điểm nào trên ảnh xem trước để chọn màu nền.",
      noCutoutYet: "Nhấn 'Xoá phông nền (AI)' hoặc chuyển sang Tách màu nhanh để bắt đầu.",
    },
    enhance: {
      autoEnhance: "Tự động đẹp",
      upscaleTitle: "Nâng độ phân giải",
      upscaleCapNote: "Giới hạn an toàn tối đa 4096px cạnh dài để trình duyệt chạy mượt.",
      presetsTitle: "Bộ lọc màu",
      lightColorTitle: "Ánh sáng & Màu sắc",
      detailTitle: "Chi tiết & Hoàn thiện",
      brightness: "Độ sáng",
      contrast: "Tương phản",
      saturation: "Bão hoà",
      warmth: "Độ ấm",
      sharpness: "Độ nét",
      denoise: "Khử nhiễu",
      vignette: "Tối góc",
      viewCompare: "So sánh chia đôi",
      viewSingle: "Xem đơn",
      presets: {
        none: "Gốc",
        vivid: "Rực rỡ",
        warmFilm: "Phim ấm",
        nordic: "Bắc Âu",
        bwCrisp: "Trắng đen",
        matte: "Nhám nhẹ",
        dramatic: "Tương phản mạnh",
        golden: "Nắng vàng",
      },
    },
    extras: {
      tabs: {
        watermark: "Watermark",
        exif: "Xoá EXIF",
        mockup: "Khung Mockup",
      },
      watermark: {
        typeLabel: "Loại dấu",
        typeText: "Chữ",
        typeLogo: "Ảnh Logo",
        textLabel: "Nội dung",
        textPlaceholder: "© Tên của bạn",
        uploadLogo: "Tải logo lên",
        changeLogo: "Đổi logo",
        fontSize: "Kích thước",
        opacity: "Độ mờ",
        color: "Màu chữ",
        rotation: "Góc xoay",
        padding: "Lề",
        layoutLabel: "Kiểu bố trí",
        layoutSingle: "Một vị trí",
        layoutTile: "Lặp chéo",
        positionLabel: "Vị trí neo",
        tileGap: "Khoảng cách lặp",
      },
      exif: {
        title: "Kiểm tra & Xoá Metadata",
        subtitle: "Quét thông tin máy ảnh, phần mềm và toạ độ GPS hoàn toàn offline.",
        cleanTitle: "Không phát hiện dữ liệu EXIF nhạy cảm",
        cleanDesc: "Tệp ảnh này không chứa toạ độ GPS hay thông tin thiết bị.",
        warningTitle: "Phát hiện metadata nhúng trong ảnh",
        warningGps: "Có toạ độ GPS! Nên xoá metadata trước khi chia sẻ công khai.",
        warningMeta: "Phát hiện thông tin máy ảnh hoặc phần mềm chỉnh sửa.",
        strippedSuccess: "Đã xoá toàn bộ metadata — xác nhận 0 thẻ nhúng.",
        stripAndDownload: "Xoá Metadata & Tải xuống",
        stripAndUse: "Xoá & Dùng tiếp",
        scanning: "Đang quét dữ liệu tệp...",
        tagColumn: "Thẻ",
        valueColumn: "Giá trị",
        gpsDetected: "Toạ độ GPS",
        noTags: "Không phát hiện thẻ metadata nào.",
        categoryFile: "Thông tin tệp",
        categoryCamera: "Máy ảnh / Thiết bị",
        categoryLocation: "Vị trí (GPS)",
        categoryOther: "Thẻ khác",
      },
      mockup: {
        backdrop: "Nền khung",
        aspectRatio: "Tỉ lệ khung",
        ratioAuto: "Tự động",
        padding: "Đệm lề",
        radius: "Bo góc",
        shadow: "Đổ bóng",
        shadowNone: "Không",
        shadowSoft: "Nhẹ",
        shadowStrong: "Sâu",
        frameChrome: "Viền cửa sổ",
        chromeNone: "Không",
        chromeDark: "macOS Tối",
        chromeLight: "macOS Sáng",
        chromeGlass: "Kính mờ",
        windowTitle: "Tiêu đề cửa sổ",
      },
    },
  },
  zh: zhDictionary,
};
