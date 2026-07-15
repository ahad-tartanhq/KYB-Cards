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
