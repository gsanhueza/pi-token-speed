import type {
  DisplayColorKey,
  ProviderOverride,
  SettingsProvider,
  TierName,
} from "../../config/types";
import type { Theme } from "@earendil-works/pi-coding-agent";
import { SETTINGS_ITEMS } from "../../settings/defaults";
import { TIERS } from "../../settings/options";
import { getGroupPrefix, isScalarField } from "../../settings/utils";
import { paint } from "../ansi";

/** Label shown for fields not set in the override block. */
export const BASE = "(base)";

/**
 * Computes the currentValue shown for a block field row.
 *
 * @param id The field or group id.
 * @param block The override block (or `{}` for base-only reads).
 * @param settings The settings provider (for base config reads).
 * @param theme The active theme, when available (paints theme color names).
 * @returns The display string.
 */
export function fieldValue(
  id: string,
  block: ProviderOverride,
  settings: SettingsProvider,
  theme?: Theme,
): string {
  // Group ids ("thresholds", "colors", "displayColors") are registered in
  // SETTINGS_ITEMS as group entries whose format() is undefined; resolve
  // them (and their children) by prefix before the scalar lookup.
  const item = isScalarField(id) ? SETTINGS_ITEMS[id] : undefined;
  if (item) {
    return id in block
      ? (item.formatPartial(block, settings.getConfig()) ?? BASE)
      : BASE;
  }

  const group = getGroupPrefix(id);
  if (!group) return "";
  const suffix = id.slice(group.length);
  switch (group) {
    case "thresholds":
      if (suffix === "")
        return TIERS.map(
          (t) => block.thresholds?.[t.key]?.toString() ?? BASE,
        ).join(" | ");
      {
        const tier = suffix.slice(1) as TierName;
        return block.thresholds?.[tier]?.toString() ?? BASE;
      }
    case "colors":
      if (suffix === "") {
        const base = settings.getConfig();
        return TIERS.map((t) =>
          paint("■", block.colors?.[t.key] ?? base.colors[t.key], theme),
        ).join(" ");
      }
      {
        const tier = suffix.slice(1) as TierName;
        return block.colors?.[tier] ?? BASE;
      }
    case "displayColors":
      if (suffix === "") {
        const base = settings.getConfig();
        return (["count", "elapsed", "ttft"] as DisplayColorKey[])
          .map((key) =>
            paint(
              "■",
              block.displayColors?.[key] ?? base.displayColors[key],
              theme,
            ),
          )
          .join(" ");
      }
      {
        const key = suffix.slice(1) as DisplayColorKey;
        return block.displayColors?.[key] ?? BASE;
      }
  }
  return "";
}
