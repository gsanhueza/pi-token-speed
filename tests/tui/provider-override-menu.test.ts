import { describe, expect, it } from "vitest";
import type { SettingItem } from "@earendil-works/pi-tui";

import type { ProviderOverrides } from "../../src/config/types";
import { paint } from "../../src/ui/ansi";
import { ProviderOverrideMenu } from "../../src/settings/menu/provider-override-menu";
import { makeSettingsMock } from "../mocks/settings";
import { makeTheme } from "../mocks/theme";

describe("ProviderOverrideMenu refresh", () => {
  /**
   * Creates a menu for a provider whose override block contains the given
   * colors, with the open colors submenu registered on the menu.
   *
   * @param overrides The shared overrides map (mutated in place on commit).
   * @returns The menu and the submenu items array it operates on.
   */
  function makeMenuWithColorsSubmenu(overrides: ProviderOverrides) {
    const settings = makeSettingsMock();
    const menu = new ProviderOverrideMenu({
      providerId: "anthropic",
      overrides,
      persist: async () => {},
      onWarning: () => {},
      settings,
    });
    const submenuItems = [
      { id: "colors.slow", label: "■ Slow", currentValue: "(base)" },
      { id: "colors.medium", label: "■ Medium", currentValue: "(base)" },
    ] as SettingItem[];
    (
      menu as unknown as { colorSubmenuItems: SettingItem[] }
    ).colorSubmenuItems = submenuItems;
    return { menu, submenuItems };
  }

  it("shows (base) for non-overridden tiers and the block value for overridden ones", () => {
    const overrides: ProviderOverrides = {
      anthropic: { colors: { slow: "#123456" } },
    };
    const { menu, submenuItems } = makeMenuWithColorsSubmenu(overrides);

    menu.refreshColorItems();

    // slow is overridden: currentValue is the block's hex
    expect(submenuItems[0].currentValue).toBe("#123456");
    // medium is not: currentValue is the (base) marker, but the label still
    // shows the effective (base config) color
    expect(submenuItems[1].currentValue).toBe("(base)");
    expect(submenuItems[1].label).toBe(
      `${paint("■", "#88cc00", makeTheme())} Medium`,
    );
  });

  it("paints the effective color in labels even when the block omits the tier", () => {
    const overrides: ProviderOverrides = { anthropic: {} };
    const { menu, submenuItems } = makeMenuWithColorsSubmenu(overrides);

    menu.refreshColorItems();

    const slow = submenuItems[0];
    expect(slow.currentValue).toBe("(base)");
    // Label swatch uses the effective color (base #ffcc00), never (base)
    expect(slow.label).toBe(`${paint("■", "#ffcc00", makeTheme())} Slow`);
  });

  it("updates the stored display color submenu items with (base) markers", () => {
    const settings = makeSettingsMock();
    const overrides: ProviderOverrides = {
      anthropic: { displayColors: { count: "#abcdef" } },
    };
    const menu = new ProviderOverrideMenu({
      providerId: "anthropic",
      overrides,
      persist: async () => {},
      onWarning: () => {},
      settings,
    });
    const submenuItems = [
      { id: "displayColors.count", label: "Count", currentValue: "(base)" },
      { id: "displayColors.elapsed", label: "Elapsed", currentValue: "(base)" },
    ] as SettingItem[];
    (
      menu as unknown as { displayColorSubmenuItems: SettingItem[] }
    ).displayColorSubmenuItems = submenuItems;

    menu.refreshDisplayColorItems();

    expect(submenuItems[0].currentValue).toBe("#abcdef");
    expect(submenuItems[1].currentValue).toBe("(base)");
  });
});
