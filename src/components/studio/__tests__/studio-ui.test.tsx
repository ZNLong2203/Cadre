// @vitest-environment jsdom
import { describe, expect, it, vi, afterEach, beforeAll } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { LocaleProvider } from "@/components/providers/locale-provider";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { BeforeAfterSlider } from "@/components/studio/before-after-slider";
import { DropzoneStage } from "@/components/studio/dropzone-stage";
import { StudioHeader } from "@/components/studio/studio-header";

beforeAll(() => {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: true,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
});

afterEach(() => {
  cleanup();
});

function renderWithProviders(ui: React.ReactElement) {
  return render(
    <ThemeProvider>
      <LocaleProvider>{ui}</LocaleProvider>
    </ThemeProvider>
  );
}

describe("StudioHeader", () => {
  it("switches suites, toggles EN/VI, and only shows Home button when file is loaded", () => {
    const onSelectSuite = vi.fn();
    const onSelectTool = vi.fn();
    const onGoHome = vi.fn();

    const { rerender } = renderWithProviders(
      <StudioHeader
        activeSuite="images"
        activeTool="transform"
        onSelectSuite={onSelectSuite}
        onSelectTool={onSelectTool}
        hasActiveFile={false}
        onGoHome={onGoHome}
        onPickNewFile={vi.fn()}
      />
    );

    expect(screen.queryByTitle("Back to home")).toBeNull();
    expect(screen.getAllByText("Transform").length).toBeGreaterThan(0);

    fireEvent.click(screen.getAllByRole("tab", { name: /PDF & Docs/i })[0]);
    expect(onSelectSuite).toHaveBeenCalledWith("docs");

    // Open language menu and switch EN -> VI -> ZH -> EN
    fireEvent.click(screen.getByRole("button", { name: /Switch language/i }));
    fireEvent.click(screen.getByRole("menuitemradio", { name: /Tiếng Việt/i }));
    expect(screen.getAllByText("Biến đổi").length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole("button", { name: /Chuyển ngôn ngữ/i }));
    fireEvent.click(screen.getByRole("menuitemradio", { name: /简体中文/i }));
    expect(screen.getAllByText("变换").length).toBeGreaterThan(0);

    // Switch back to EN so state stays clean
    fireEvent.click(screen.getByRole("button", { name: /切换语言/i }));
    fireEvent.click(screen.getByRole("menuitemradio", { name: /English/i }));
    expect(screen.getAllByText("Transform").length).toBeGreaterThan(0);

    rerender(
      <ThemeProvider>
        <LocaleProvider>
          <StudioHeader
            activeSuite="docs"
            activeTool="pdf-merge"
            onSelectSuite={onSelectSuite}
            onSelectTool={onSelectTool}
            hasActiveFile={true}
            onGoHome={onGoHome}
            onPickNewFile={vi.fn()}
          />
        </LocaleProvider>
      </ThemeProvider>
    );

    expect(screen.getAllByTitle("Back to home").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Merge").length).toBeGreaterThan(0);
  });
});

describe("DropzoneStage", () => {
  it("filters 10-tool directory cleanly and triggers onSelectTool", () => {
    const onSelectTool = vi.fn();
    renderWithProviders(
      <DropzoneStage
        activeSuite="images"
        activeTool="transform"
        onFilesSelected={vi.fn()}
        onSelectImageSample={vi.fn().mockResolvedValue(undefined)}
        onSelectDocSample={vi.fn().mockResolvedValue(undefined)}
        onSelectTool={onSelectTool}
        onOpenPicker={vi.fn()}
        errorMessage={null}
      />
    );

    // All 10 tools initially visible
    expect(screen.getByText("Merge PDF")).toBeTruthy();
    expect(screen.getByText("Resize, Crop & Rotate")).toBeTruthy();
    expect(screen.getByText("Frequently Asked Questions")).toBeTruthy();

    // Clicking a tool card selects it
    fireEvent.click(screen.getByText("Merge PDF"));
    expect(onSelectTool).toHaveBeenCalledWith("pdf-merge");

    // Filter to PDF & Docs only
    const docsFilter = screen.getAllByRole("button", { name: "PDF & Docs" })[0];
    fireEvent.click(docsFilter);
    expect(screen.queryByText("Resize, Crop & Rotate")).toBeNull();
    expect(screen.getByText("Merge PDF")).toBeTruthy();
  });
});

describe("BeforeAfterSlider", () => {
  it("renders labels and adjusts split value with keyboard arrows", () => {
    render(
      <BeforeAfterSlider
        beforeSrc="data:image/png;base64,AAAA"
        afterSrc="data:image/png;base64,BBBB"
        beforeLabel="Before"
        afterLabel="After"
        aspectWidth={800}
        aspectHeight={600}
      />
    );

    const slider = screen.getByRole("slider", { name: "Before / After" });
    expect(slider.getAttribute("aria-valuenow")).toBe("50");
    fireEvent.keyDown(slider, { key: "ArrowRight" });
    expect(slider.getAttribute("aria-valuenow")).toBe("54");
    fireEvent.keyDown(slider, { key: "ArrowLeft" });
    expect(slider.getAttribute("aria-valuenow")).toBe("50");
  });
});
