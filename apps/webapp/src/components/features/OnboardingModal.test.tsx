import { fireEvent, render, screen } from "@testing-library/react";
import React from "react";
import { describe, expect, it, vi } from "vitest";

import { OnboardingModal } from "./OnboardingModal";

function createProps(overrides: Partial<React.ComponentProps<typeof OnboardingModal>> = {}) {
  return {
    error: null,
    onCloseError: vi.fn(),
    selectedStarterCategories: [] as string[],
    setSelectedStarterCategories: vi.fn(),
    starterItems: [{ name: "", categoryName: "Еда" }],
    setStarterItems: vi.fn(),
    starterCategories: ["Еда", "Аптека"],
    starterItemHints: ["Кофе"],
    starterCategoryOptions: ["Еда", "Аптека"],
    onFinish: vi.fn().mockResolvedValue(undefined),
    ...overrides
  };
}

describe("OnboardingModal", () => {
  it("renders the single screen with intro, categories and starter items", () => {
    render(<OnboardingModal {...createProps()} />);
    expect(screen.getByText(/Помогает помнить о товарах/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Стартовые категории" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /Первые товары/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Еда" })).toBeInTheDocument();
    expect(screen.getByLabelText("Стартовый товар 1")).toBeInTheDocument();
  });

  it("exposes selection state via aria-pressed on choice buttons", () => {
    render(<OnboardingModal {...createProps({ selectedStarterCategories: ["Еда"] })} />);
    expect(screen.getByRole("button", { name: "Еда" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Аптека" })).toHaveAttribute(
      "aria-pressed",
      "false"
    );
  });

  it("toggles starter category selection", () => {
    const setSelectedStarterCategories = vi.fn();
    render(<OnboardingModal {...createProps({ setSelectedStarterCategories })} />);
    fireEvent.click(screen.getByRole("button", { name: "Еда" }));
    expect(setSelectedStarterCategories).toHaveBeenCalledWith(expect.any(Function));
  });

  it("updates starter item name", () => {
    const setStarterItems = vi.fn();
    render(<OnboardingModal {...createProps({ setStarterItems })} />);
    fireEvent.change(screen.getByLabelText("Стартовый товар 1"), {
      target: { value: "Чай" }
    });
    expect(setStarterItems).toHaveBeenCalledWith(expect.any(Function));
  });

  it("finishes onboarding with the chosen setup", () => {
    const onFinish = vi.fn().mockResolvedValue(undefined);
    render(<OnboardingModal {...createProps({ onFinish })} />);
    fireEvent.click(screen.getByRole("button", { name: "Начать" }));
    expect(onFinish).toHaveBeenCalledWith();
  });

  it("skips the setup entirely", () => {
    const onFinish = vi.fn().mockResolvedValue(undefined);
    render(<OnboardingModal {...createProps({ onFinish })} />);
    fireEvent.click(screen.getByRole("button", { name: "Пропустить" }));
    expect(onFinish).toHaveBeenCalledWith(true);
  });
});
