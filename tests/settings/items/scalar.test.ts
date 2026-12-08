import { describe, expect, it } from "vitest";

import type { TokenSpeedConfig } from "../../../src/config/types";
import { ScalarSettingsItem } from "../../../src/settings/items/scalar";

class NumericItem extends ScalarSettingsItem<number> {
  constructor() {
    super({
      id: "slidingWindow",
      label: "Sliding window",
      description: "test",
      default: 1000,
      min: 100,
      max: 30000,
    });
  }
}

class ZeroMinItem extends ScalarSettingsItem<number> {
  constructor() {
    super({
      id: "updateInterval",
      label: "Update interval",
      description: "test",
      default: 0,
      min: 0,
    });
  }
}

describe("ScalarSettingsItem numeric setConfig", () => {
  const item = new NumericItem();

  it("parses a valid numeric string", () => {
    const result = item.setConfig({} as TokenSpeedConfig, "5000");
    expect(result).toEqual({ valid: true, config: { slidingWindow: 5000 } });
  });

  it("rejects a non-numeric string instead of persisting NaN", () => {
    const result = item.setConfig({} as TokenSpeedConfig, "abc");
    expect(result.valid).toBe(false);
    expect(result.errors?.[0]).toContain('Invalid slidingWindow: "abc"');
  });

  it("rejects values outside min/max", () => {
    expect(item.setConfig({} as TokenSpeedConfig, "50").valid).toBe(false);
    expect(item.setConfig({} as TokenSpeedConfig, "40000").valid).toBe(false);
  });

  it("accepts values at the min/max boundaries", () => {
    expect(item.setConfig({} as TokenSpeedConfig, "100")).toEqual({
      valid: true,
      config: { slidingWindow: 100 },
    });
    expect(item.setConfig({} as TokenSpeedConfig, "30000")).toEqual({
      valid: true,
      config: { slidingWindow: 30000 },
    });
  });

  it("validate() enforces a min of 0 (truthy-check regression)", () => {
    const zeroMin = new ZeroMinItem();
    expect(zeroMin.validate(0)).toEqual({ valid: true, corrected: 0 });
    expect(zeroMin.validate(-5).valid).toBe(false);
    expect(zeroMin.validate("abc").valid).toBe(false);
  });
});
