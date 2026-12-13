import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useIsMobile } from "@/hooks/use-mobile";

function mockViewport(width: number) {
  let listener: (() => void) | undefined;

  Object.defineProperty(window, "innerWidth", {
    configurable: true,
    writable: true,
    value: width,
  });

  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: width < 768,
      media: query,
      addEventListener: (_event: string, cb: () => void) => {
        listener = cb;
      },
      removeEventListener: vi.fn(),
    })),
  });

  return {
    resizeTo(nextWidth: number) {
      window.innerWidth = nextWidth;
      listener?.();
    },
  };
}

describe("useIsMobile", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("tracks viewport transitions across the 768px breakpoint", () => {
    const viewport = mockViewport(1024);
    const { result } = renderHook(() => useIsMobile());

    expect(result.current).toBe(false);

    act(() => {
      viewport.resizeTo(390);
    });

    expect(result.current).toBe(true);
  });
});
