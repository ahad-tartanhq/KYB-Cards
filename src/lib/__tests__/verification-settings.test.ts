import { describe, expect, it, beforeEach } from "vitest";
import { useApp } from "../store";

describe("global verification settings", () => {
  beforeEach(() => {
    useApp.getState().resetPrototypeData();
  });

  it("defaults to verification enabled", () => {
    expect(useApp.getState().verificationEnabled).toBe(true);
  });

  it("turning verification off updates the flag", () => {
    useApp.getState().setVerificationEnabled(false);
    expect(useApp.getState().verificationEnabled).toBe(false);
  });

  it("turning verification back on restores the enabled state", () => {
    useApp.getState().setVerificationEnabled(false);
    expect(useApp.getState().verificationEnabled).toBe(false);
    useApp.getState().setVerificationEnabled(true);
    expect(useApp.getState().verificationEnabled).toBe(true);
  });

  it("resetPrototypeData restores verification to enabled", () => {
    useApp.getState().setVerificationEnabled(false);
    useApp.getState().resetPrototypeData();
    expect(useApp.getState().verificationEnabled).toBe(true);
  });
});

describe("global verification level & sources", () => {
  beforeEach(() => {
    useApp.getState().resetPrototypeData();
  });

  it("defaults to Basic with a single CIN source", () => {
    expect(useApp.getState().verificationLevel).toBe("BASIC");
    expect(useApp.getState().verificationSources).toEqual(["CIN"]);
  });

  it("setVerificationSources updates the sources", () => {
    useApp.getState().setVerificationLevel("EXTRA");
    useApp.getState().setVerificationSources(["CIN", "GST"]);
    expect(useApp.getState().verificationSources).toEqual(["CIN", "GST"]);
  });

  it("keeps sources when switching level to one they still satisfy", () => {
    useApp.getState().setVerificationLevel("CUSTOM");
    useApp.getState().setVerificationSources(["CIN"]);
    useApp.getState().setVerificationLevel("BASIC");
    expect(useApp.getState().verificationSources).toEqual(["CIN"]);
  });

  it("resets sources when switching from Build Custom (4 sources) down to Basic", () => {
    useApp.getState().setVerificationLevel("CUSTOM");
    useApp.getState().setVerificationSources(["PAN", "CIN", "GST", "EPFO"]);
    useApp.getState().setVerificationLevel("BASIC");
    expect(useApp.getState().verificationSources).toEqual([]);
  });

  it("resets sources when switching to Extra with an invalid count", () => {
    useApp.getState().setVerificationLevel("CUSTOM");
    useApp.getState().setVerificationSources(["PAN"]);
    useApp.getState().setVerificationLevel("EXTRA");
    expect(useApp.getState().verificationSources).toEqual([]);
  });

  it("resetPrototypeData restores the default level and sources", () => {
    useApp.getState().setVerificationLevel("CUSTOM");
    useApp.getState().setVerificationSources(["PAN", "CIN", "GST"]);
    useApp.getState().resetPrototypeData();
    expect(useApp.getState().verificationLevel).toBe("BASIC");
    expect(useApp.getState().verificationSources).toEqual(["CIN"]);
  });
});

describe("per-check enable/disable overrides", () => {
  beforeEach(() => {
    useApp.getState().resetPrototypeData();
  });

  it("defaults to an empty override map (everything enabled)", () => {
    expect(useApp.getState().checkOverrides).toEqual({});
  });

  it("setCheckEnabled(false) records an explicit disable", () => {
    useApp.getState().setCheckEnabled("CIN status is valid", false);
    expect(useApp.getState().checkOverrides).toEqual({ "CIN status is valid": false });
  });

  it("setCheckEnabled(true) after a disable re-enables it", () => {
    useApp.getState().setCheckEnabled("CIN status is valid", false);
    useApp.getState().setCheckEnabled("CIN status is valid", true);
    expect(useApp.getState().checkOverrides["CIN status is valid"]).toBe(true);
  });

  it("does not disturb overrides for other labels", () => {
    useApp.getState().setCheckEnabled("CIN status is valid", false);
    useApp.getState().setCheckEnabled("GST status is valid", false);
    expect(useApp.getState().checkOverrides).toEqual({
      "CIN status is valid": false,
      "GST status is valid": false,
    });
  });

  it("resetPrototypeData clears all overrides", () => {
    useApp.getState().setCheckEnabled("CIN status is valid", false);
    useApp.getState().resetPrototypeData();
    expect(useApp.getState().checkOverrides).toEqual({});
  });
});
