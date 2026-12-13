import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ModeToggle } from "@/components/shared/mode-toggle";
import { loadMessages } from "@/i18n/messages";

const enMessages = await loadMessages("en");
const mockSetTheme = vi.fn();

vi.mock("next-themes", () => ({
  useTheme: () => ({
    setTheme: mockSetTheme,
  }),
}));

vi.mock("next-intl", () => ({
  useTranslations: () => (key: string) => {
    const themeMessages = enMessages.Common.theme as Record<string, string>;
    return themeMessages[key] ?? key;
  },
}));

describe("ModeToggle", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("switches between light, dark, and system themes", async () => {
    render(<ModeToggle />);

    const trigger = screen.getByRole("button", { name: "Toggle theme" });
    fireEvent.pointerDown(trigger);
    fireEvent.click(trigger);

    const darkOption = await screen.findByText("Dark");
    fireEvent.click(darkOption);
    expect(mockSetTheme).toHaveBeenCalledWith("dark");

    fireEvent.pointerDown(trigger);
    fireEvent.click(trigger);

    const lightOption = await screen.findByText("Light");
    fireEvent.click(lightOption);
    expect(mockSetTheme).toHaveBeenCalledWith("light");
  });
});
