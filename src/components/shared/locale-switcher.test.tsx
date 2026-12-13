import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { loadMessages } from "@/i18n/messages";
import { LocaleSwitcher } from "@/components/shared/locale-switcher";

const enMessages = await loadMessages("en");

const mockReplace = vi.fn();
let mockLocale = "en";
let mockPathname = "/sign-in";

vi.mock("next-intl", () => ({
  useLocale: () => mockLocale,
  useTranslations: () => (key: string) => {
    if (key === "languageLabel") return enMessages.Common.languageLabel;
    if (key === "locales.en") return enMessages.Common.locales.en;
    if (key === "locales.pt-BR") return enMessages.Common.locales["pt-BR"];
    return key;
  },
}));

vi.mock("@/i18n/navigation", () => ({
  useRouter: () => ({ replace: mockReplace }),
  usePathname: () => mockPathname,
}));

describe("LocaleSwitcher", () => {
  beforeEach(() => {
    mockLocale = "en";
    mockPathname = "/sign-in";
    mockReplace.mockReset();
  });

  it("displays the active locale label and switches routes to the chosen locale", async () => {
    render(<LocaleSwitcher />);

    const trigger = screen.getByRole("combobox", { name: "Language" });
    expect(trigger.textContent).toContain("English");

    fireEvent.click(trigger);

    const ptOption = await screen.findByRole("option", {
      name: "Português (Brasil)",
    });
    fireEvent.pointerDown(ptOption);
    fireEvent.click(ptOption);

    expect(mockReplace).toHaveBeenCalledTimes(1);
    expect(mockReplace).toHaveBeenCalledWith("/sign-in", { locale: "pt-BR" });
  });

  it("does not trigger navigation when selecting the current locale", async () => {
    mockLocale = "pt-BR";
    mockPathname = "/dashboard";

    render(<LocaleSwitcher />);

    const trigger = screen.getByRole("combobox", { name: "Language" });
    expect(trigger.textContent).toContain("Português (Brasil)");

    fireEvent.click(trigger);

    const ptOption = await screen.findByRole("option", {
      name: "Português (Brasil)",
    });
    fireEvent.pointerDown(ptOption);
    fireEvent.click(ptOption);

    expect(mockReplace).not.toHaveBeenCalled();
  });
});
