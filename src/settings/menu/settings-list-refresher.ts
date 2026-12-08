import type { Theme } from "@earendil-works/pi-coding-agent";
import type { SettingItem } from "@earendil-works/pi-tui";
import type {
  Colors,
  DisplayColorKey,
  DisplayColors,
  Thresholds,
  TierName,
} from "../../config/types";
import { paint } from "../../ui/ansi";
import { DISPLAY_COLOR_LABELS } from "../items/display-colors/color";
import { TIERS } from "../options";
import type { AbstractSettingsMenu } from "./abstract-settings-menu";

/**
 * Source of threshold and color values for a settings menu.
 */
export interface ValueSource {
  getThresholds(): Thresholds;
  getColors(): Colors;
  getDisplayColors(): DisplayColors;
}

/**
 * Generic refresher for threshold and color rows across the main list,
 * stored submenu items, and the active submenu (if open).
 *
 * Used by both `SettingsMenu` and `ProviderOverrideMenu` to avoid
 * duplicating refresh logic. Reads list state from the parent
 * `AbstractSettingsMenu` subclass.
 */
export class SettingsListRefresher {
  /** Active theme for painting theme color names (set by the menu on create). */
  theme?: Theme;

  constructor(
    private readonly source: ValueSource,
    private readonly menu: AbstractSettingsMenu,
  ) {}

  /**
   * Refreshes tier-level threshold items in the stored submenu
   * and the active submenu (if thresholds is open).
   *
   * Does NOT update the group row — callers should update that themselves.
   */
  refreshThresholds(): void {
    const thresholds = this.source.getThresholds();

    if (this.menu.thresholdSubmenuItems) {
      for (const { key } of TIERS) {
        const item = this.menu.thresholdSubmenuItems.find(
          (i) => i.id === `thresholds.${key}`,
        );
        if (item) {
          item.currentValue = thresholds[key].toString();
        }
      }
    }

    if (this.menu.activeSubmenuList) {
      for (const { key } of TIERS) {
        this.menu.activeSubmenuList.updateValue(
          `thresholds.${key}`,
          thresholds[key].toString(),
        );
      }
      this.menu.activeSubmenuList.invalidate();
    }
  }

  /**
   * Refreshes tier-level color items in the stored submenu
   * and the active submenu (if colors is open).
   *
   * Does NOT update the group row — callers should update that themselves.
   *
   * @param currentValues Optional per-tier override for the displayed
   *   `currentValue` (the label always shows the effective color). Used by
   *   the provider override menu to display `(base)` for non-overridden tiers.
   */
  refreshColors(currentValues?: Partial<Record<TierName, string>>): void {
    const colors = this.source.getColors();

    if (this.menu.colorSubmenuItems) {
      for (const { key, label } of TIERS) {
        const item = this.menu.colorSubmenuItems.find(
          (i) => i.id === `colors.${key}`,
        );
        if (item) {
          item.label = `${paint("■", colors[key], this.theme)} ${label}`;
          item.currentValue = currentValues?.[key] ?? colors[key];
        }
      }
    }

    if (this.menu.activeSubmenuList) {
      const internalItems = (
        this.menu.activeSubmenuList as unknown as { items: SettingItem[] }
      ).items;
      for (const { key, label } of TIERS) {
        this.menu.activeSubmenuList.updateValue(
          `colors.${key}`,
          currentValues?.[key] ?? colors[key],
        );
        if (internalItems) {
          const item = internalItems.find(
            (i: SettingItem) => i.id === `colors.${key}`,
          );
          if (item) {
            item.label = `${paint("■", colors[key], this.theme)} ${label}`;
          }
        }
      }
      this.menu.activeSubmenuList.invalidate();
    }
  }

  /**
   * Refreshes display color items in the stored submenu
   * and the active submenu (if displayColors is open).
   *
   * Does NOT update the group row — callers should update that themselves.
   *
   * @param currentValues Optional per-key override for the displayed
   *   `currentValue` (the label always shows the effective color). Used by
   *   the provider override menu to display `(base)` for non-overridden keys.
   */
  refreshDisplayColors(
    currentValues?: Partial<Record<DisplayColorKey, string>>,
  ): void {
    const displayColors = this.source.getDisplayColors();

    if (this.menu.displayColorSubmenuItems) {
      for (const key of ["count", "elapsed", "ttft"] as const) {
        const item = this.menu.displayColorSubmenuItems.find(
          (i) => i.id === `displayColors.${key}`,
        );
        if (item) {
          item.label = `${paint("■", displayColors[key], this.theme)} ${
            DISPLAY_COLOR_LABELS[key]
          }`;
          item.currentValue =
            currentValues?.[key] ?? (displayColors[key] || "(none)");
        }
      }
    }

    if (this.menu.activeSubmenuList) {
      const internalItems = (
        this.menu.activeSubmenuList as unknown as { items: SettingItem[] }
      ).items;
      for (const key of ["count", "elapsed", "ttft"] as const) {
        this.menu.activeSubmenuList.updateValue(
          `displayColors.${key}`,
          currentValues?.[key] ?? (displayColors[key] || "(none)"),
        );
        if (internalItems) {
          const item = internalItems.find(
            (i: SettingItem) => i.id === `displayColors.${key}`,
          );
          if (item) {
            item.label = `${paint("■", displayColors[key], this.theme)} ${
              DISPLAY_COLOR_LABELS[key]
            }`;
            item.currentValue =
              currentValues?.[key] ?? (displayColors[key] || "(none)");
          }
        }
      }
      this.menu.activeSubmenuList.invalidate();
    }
  }
}
