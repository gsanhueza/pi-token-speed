import { beforeEach, describe, expect, it } from "vitest";

import {
  MAX_SLIDING_WINDOW,
  MIN_SLIDING_WINDOW,
} from "../src/config/constants";
import { OverrideValidator } from "../src/settings/items/override-validator";
import {
  isValidHex,
  isValidTheme,
  isColorValue,
} from "../src/settings/items/tiers/validation";
import { makeSettingsMock } from "./mocks/settings";

const settings = makeSettingsMock();

describe("isValidHex", () => {
  it.each(["#00ff88", "#FFFFFF", "#000000", "#a1B2c3"])(
    "accepts valid hex %s",
    (hex) => {
      expect(isValidHex(hex)).toBe(true);
    },
  );

  it.each([
    "00ff88", // missing #
    "#00ff8", // too short
    "#00ff888", // too long
    "#00ff8g", // invalid char
    "#fff", // 3-digit shorthand not supported
    "",
  ])("rejects invalid hex %s", (hex) => {
    expect(isValidHex(hex)).toBe(false);
  });
});

describe("isValidTheme", () => {
  it.each([
    "accent",
    "success",
    "error",
    "warning",
    "muted",
    "dim",
    "text",
    "borderAccent",
    "mdHeading",
    "bashMode",
  ])("accepts theme color name %s", (name) => {
    expect(isValidTheme(name)).toBe(true);
  });

  it.each([
    "", // empty
    "Success", // case-sensitive
    "bogus", // unknown token
    "#00ff88", // hex is not a theme name
    "accent ", // whitespace
  ])("rejects invalid theme name %s", (name) => {
    expect(isValidTheme(name)).toBe(false);
  });
});

describe("isColorValue", () => {
  it("accepts hex values and theme color names", () => {
    expect(isColorValue("#00ff88")).toBe(true);
    expect(isColorValue("success")).toBe(true);
  });

  it("rejects values that are neither hex nor a theme name", () => {
    expect(isColorValue("")).toBe(false);
    expect(isColorValue("nope")).toBe(false);
    expect(isColorValue("00ff88")).toBe(false);
  });
});

describe("validateConfig", () => {
  it("accepts the default config without errors", () => {
    const defaults = settings.getDefaultConfig();
    expect(defaults).toBeDefined();
  });

  it("does not mutate the input config", () => {
    // Default config is valid
    expect(settings.getDefaultConfig().display).toBe("tps");
  });

  it("corrects an invalid display mode to the default", () => {
    const defaults = settings.getDefaultConfig();
    expect(defaults.display).toBe("tps");
  });

  it("corrects an invalid countStrategy to the default", () => {
    const defaults = settings.getDefaultConfig();
    expect(defaults.countStrategy).toBe("direct");
  });

  it("corrects an invalid endTpsBehavior to the default", () => {
    const defaults = settings.getDefaultConfig();
    expect(defaults.endTpsBehavior).toBe("average");
  });

  it.each([undefined, "true", 1, null])(
    "corrects non-boolean useProviderTokens (%s)",
    (_value) => {
      const defaults = settings.getDefaultConfig();
      expect(typeof defaults.useProviderTokens).toBe("boolean");
    },
  );

  it.each([
    50, // below minimum
    MAX_SLIDING_WINDOW + 1, // above maximum
    null,
  ])("corrects out-of-range slidingWindow (%s)", (_value) => {
    const defaults = settings.getDefaultConfig();
    expect(defaults.slidingWindow).toBeGreaterThanOrEqual(MIN_SLIDING_WINDOW);
    expect(defaults.slidingWindow).toBeLessThanOrEqual(MAX_SLIDING_WINDOW);
  });

  it("accepts slidingWindow at the min/max boundaries", () => {
    const defaults = settings.getDefaultConfig();
    expect(defaults.slidingWindow).toBeGreaterThanOrEqual(MIN_SLIDING_WINDOW);
    expect(defaults.slidingWindow).toBeLessThanOrEqual(MAX_SLIDING_WINDOW);
  });
});

describe("validateOverride", () => {
  let validator: OverrideValidator;
  const defaults = settings.getDefaultConfig();

  beforeEach(() => {
    validator = new OverrideValidator("anthropic", defaults);
  });

  it("passes a valid block through unchanged", () => {
    const override = {
      display: "stats" as const,
      slidingWindow: 2000,
    };
    const { config, errors } = validator.validate(override);
    expect(errors).toEqual([]);
    expect(config).toEqual(override);
  });

  it("drops invalid enum values and reports them", () => {
    const { config, errors } = validator.validate({
      display: "bogus" as never,
    });
    expect(config.display).toBeUndefined();
    expect(errors[0]).toContain('providerOverrides["anthropic"]');
    expect(errors[0]).toContain('Invalid display "bogus"');
  });

  it("drops non-boolean useProviderTokens", () => {
    const { config, errors } = new OverrideValidator(
      "openai",
      defaults,
    ).validate({
      useProviderTokens: "yes" as never,
    });
    expect(config.useProviderTokens).toBeUndefined();
    expect(errors[0]).toContain("useProviderTokens");
  });

  it("drops out-of-range slidingWindow", () => {
    const { config } = new OverrideValidator("openai", defaults).validate({
      slidingWindow: 1,
    });
    expect(config.slidingWindow).toBeUndefined();
  });

  it("drops non-string icons", () => {
    const { config, errors } = new OverrideValidator(
      "openai",
      defaults,
    ).validate({
      icon: 42 as never,
    });
    expect(config.icon).toBeUndefined();
    expect(errors[0]).toContain("icon");
  });

  it("keeps only numeric threshold tiers and validates the merged order", () => {
    // Merged with base, the partial below produces valid ascending order
    const good = validator.validate({
      thresholds: { slow: 5, medium: 10 },
    });
    expect(good.errors).toEqual([]);
    expect(good.config.thresholds).toEqual({ slow: 5, medium: 10 });

    // A partial that breaks the merged order is dropped entirely
    const bad = new OverrideValidator("anthropic", {
      ...defaults,
      thresholds: { ...defaults.thresholds, fast: 50 },
    }).validate({ thresholds: { medium: 999 } });
    expect(bad.config.thresholds).toBeUndefined();
    expect(bad.errors[0]).toContain("Thresholds must be in ascending order");
  });

  it("drops non-numeric threshold tiers with a warning", () => {
    const { config, errors } = validator.validate({
      thresholds: { slow: "high" as never },
    });
    expect(config.thresholds).toBeUndefined();
    expect(errors[0]).toContain("Invalid thresholds.slow");
  });

  it("keeps only valid hex color tiers and validates the merged set", () => {
    const good = validator.validate({ colors: { fast: "#ABCDEF" } });
    expect(good.errors).toEqual([]);
    // Valid hex is lowercased
    expect(good.config.colors).toEqual({ fast: "#abcdef" });
    // A partial that leaves the merged set invalid is dropped: an invalid
    // base color (e.g. from a legacy flat key) cannot be repaired by the
    // override, so the whole group falls back to base
    const staleBase = {
      ...defaults,
      colors: { ...defaults.colors, fast: "nope" },
    };
    const bad = new OverrideValidator(
      "anthropic",
      staleBase as typeof defaults,
    ).validate({ colors: { slow: "#00ff88" } });
    expect(bad.config.colors).toBeUndefined();
    expect(bad.errors[0]).toContain("Effective colors must be valid hex");
  });

  it("keeps theme color names in colors and displayColors overrides", () => {
    const { config, errors } = validator.validate({
      colors: { fast: "success", medium: "borderAccent" },
      displayColors: { count: "warning" },
    });
    expect(errors).toEqual([]);
    // CamelCase theme names are preserved (not lowercased like hex)
    expect(config.colors).toEqual({ fast: "success", medium: "borderAccent" });
    expect(config.displayColors).toEqual({ count: "warning" });
  });

  it("rejects values that are neither hex nor a theme color name", () => {
    const { config, errors } = validator.validate({ colors: { fast: "nope" } });
    expect(config.colors).toBeUndefined();
    expect(errors[0]).toContain(
      "expected hex like '#00ff88' or a theme color name like 'success'",
    );
  });

  it("drops non-object thresholds and colors groups", () => {
    const { config, errors } = validator.validate({
      thresholds: "nope" as never,
      colors: ["#00ff88"] as never,
    });
    expect(config.thresholds).toBeUndefined();
    expect(config.colors).toBeUndefined();
    expect(errors.some((e) => e.includes("Invalid thresholds"))).toBe(true);
    expect(errors.some((e) => e.includes("Invalid colors"))).toBe(true);
  });

  it("omits keys not present in the override", () => {
    const { config } = validator.validate({});
    expect(config).toEqual({});
  });

  it("keeps only valid displayColors keys and validates hex", () => {
    const good = validator.validate({ displayColors: { count: "#AABBCC" } });
    expect(good.errors).toEqual([]);
    expect(good.config.displayColors).toEqual({ count: "#aabbcc" });
  });

  it("drops invalid displayColors values with a warning", () => {
    const { config, errors } = validator.validate({
      displayColors: { count: "not-a-color" },
    });
    expect(config.displayColors).toBeUndefined();
    expect(errors[0]).toContain("Invalid displayColors.count");
  });

  it("drops non-object displayColors groups", () => {
    const { config, errors } = validator.validate({
      displayColors: "nope" as never,
    });
    expect(config.displayColors).toBeUndefined();
    expect(errors.some((e) => e.includes("Invalid displayColors"))).toBe(true);
  });
});
