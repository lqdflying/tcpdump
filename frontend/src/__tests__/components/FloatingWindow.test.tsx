import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, act } from "@testing-library/react";
import { useState } from "react";
import { FloatingWindow } from "@/components/FloatingWindow";

interface Geom {
  x: number;
  y: number;
  w: number;
  h: number;
}

const DEFAULT_VIEWPORT = { width: 1024, height: 768 };
const VIEWPORT_MARGIN = 12;

function setViewport(width: number, height: number) {
  Object.defineProperty(window, "innerWidth", {
    configurable: true,
    writable: true,
    value: width,
  });
  Object.defineProperty(window, "innerHeight", {
    configurable: true,
    writable: true,
    value: height,
  });
}

function numericStyle(element: HTMLElement, propertyName: keyof CSSStyleDeclaration) {
  const rawValue = element.style[propertyName];
  return Number.parseFloat(String(rawValue));
}

function expectWindowInsideViewport(element: HTMLElement) {
  const left = numericStyle(element, "left");
  const top = numericStyle(element, "top");
  const width = numericStyle(element, "width");
  const height = numericStyle(element, "height");

  expect(left).toBeGreaterThanOrEqual(VIEWPORT_MARGIN);
  expect(top).toBeGreaterThanOrEqual(VIEWPORT_MARGIN);
  expect(left + width).toBeLessThanOrEqual(window.innerWidth - VIEWPORT_MARGIN);
  expect(top + height).toBeLessThanOrEqual(window.innerHeight - VIEWPORT_MARGIN);
}

function renderFloatingWindow(initialGeom: Geom) {
  const onDock = vi.fn();
  const onClose = vi.fn();
  const geometryChanges: Geom[] = [];

  function Harness() {
    const [geom, setGeom] = useState(initialGeom);

    return (
      <FloatingWindow
        geom={geom}
        onChange={(nextGeom) => {
          geometryChanges.push(nextGeom);
          setGeom(nextGeom);
        }}
        onDock={onDock}
        onClose={onClose}
        title="AI Tools"
      >
        <div>Panel content</div>
      </FloatingWindow>
    );
  }

  render(<Harness />);

  return {
    floatingWindow: screen.getByRole("dialog", { name: "AI Tools" }),
    header: screen.getByText("AI Tools").closest("div") as HTMLElement,
    resizeGrip: screen.getByRole("separator", { name: "Resize AI Tools panel" }),
    geometryChanges,
    onDock,
    onClose,
  };
}

describe("FloatingWindow", () => {
  beforeEach(() => {
    setViewport(DEFAULT_VIEWPORT.width, DEFAULT_VIEWPORT.height);
    vi.clearAllMocks();
  });

  afterEach(() => {
    setViewport(DEFAULT_VIEWPORT.width, DEFAULT_VIEWPORT.height);
  });

  it("keeps stale persisted geometry fully inside a smaller viewport", () => {
    setViewport(420, 320);
    const { floatingWindow, geometryChanges } = renderFloatingWindow({
      x: 900,
      y: 700,
      w: 900,
      h: 700,
    });

    expectWindowInsideViewport(floatingWindow);
    expect(numericStyle(floatingWindow, "width")).toBe(396);
    expect(numericStyle(floatingWindow, "height")).toBe(296);
    expect(geometryChanges.at(-1)).toEqual({ x: 12, y: 12, w: 396, h: 296 });
  });

  it("re-clamps the window when the browser viewport shrinks while open", () => {
    const { floatingWindow, geometryChanges } = renderFloatingWindow({
      x: 200,
      y: 100,
      w: 480,
      h: 500,
    });

    setViewport(360, 280);
    act(() => {
      window.dispatchEvent(new Event("resize"));
    });

    expectWindowInsideViewport(floatingWindow);
    expect(numericStyle(floatingWindow, "width")).toBe(336);
    expect(numericStyle(floatingWindow, "height")).toBe(256);
    expect(geometryChanges.at(-1)).toEqual({ x: 12, y: 12, w: 336, h: 256 });
  });

  it("keeps dragging constrained to the visible viewport edges", () => {
    const { floatingWindow, header, geometryChanges } = renderFloatingWindow({
      x: 100,
      y: 80,
      w: 320,
      h: 240,
    });

    act(() => {
      header.dispatchEvent(
        new MouseEvent("pointerdown", { clientX: 100, clientY: 100, bubbles: true }),
      );
      header.dispatchEvent(
        new MouseEvent("pointermove", { clientX: 1000, clientY: 900 }),
      );
      header.dispatchEvent(new MouseEvent("pointerup"));
    });

    expectWindowInsideViewport(floatingWindow);
    expect(geometryChanges.at(-1)).toEqual({ x: 692, y: 516, w: 320, h: 240 });
  });

  it("keeps resizing constrained to the visible viewport edges", () => {
    const { floatingWindow, resizeGrip, geometryChanges } = renderFloatingWindow({
      x: 100,
      y: 80,
      w: 320,
      h: 240,
    });

    act(() => {
      resizeGrip.dispatchEvent(
        new MouseEvent("pointerdown", { clientX: 100, clientY: 100, bubbles: true }),
      );
      resizeGrip.dispatchEvent(
        new MouseEvent("pointermove", { clientX: 1400, clientY: 1100 }),
      );
      resizeGrip.dispatchEvent(new MouseEvent("pointerup"));
    });

    expectWindowInsideViewport(floatingWindow);
    expect(geometryChanges.at(-1)).toEqual({ x: 12, y: 12, w: 1000, h: 744 });
  });

  it("adapts below the normal minimum size on very small viewports", () => {
    setViewport(240, 180);
    const { floatingWindow, geometryChanges } = renderFloatingWindow({
      x: 50,
      y: 40,
      w: 480,
      h: 500,
    });

    expectWindowInsideViewport(floatingWindow);
    expect(numericStyle(floatingWindow, "width")).toBe(216);
    expect(numericStyle(floatingWindow, "height")).toBe(156);
    expect(geometryChanges.at(-1)).toEqual({ x: 12, y: 12, w: 216, h: 156 });
  });
});
