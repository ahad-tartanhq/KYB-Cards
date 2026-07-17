import { describe, expect, it } from "vitest";
import { runVerification } from "../verification-engine";
import { generateChecksForSources } from "../execution-planner";
import type { Corporate, VerificationLevel, VerificationRun, VerificationSource } from "../types";

/** Mirrors the corporate-creation logic used by the routes: a corporate is
 * always created, whatever the verification outcome (spec section 2.4). */
function createCorporateFromRun(
  level: VerificationLevel,
  sources: VerificationSource[],
  companyName: string,
  run: VerificationRun,
): Corporate {
  return {
    id: crypto.randomUUID(),
    companyName,
    corporateReferenceId: "REF-TEST",
    createdAt: new Date().toISOString(),
    level,
    sources,
    verificationStatus:
      run.verdict === "VERIFIED"
        ? "Verified"
        : run.verdict === "PENDING_REVIEW"
          ? "Pending Review"
          : "Not Verified",
    latestVerificationRunId: run.id,
    score: run.internalScore,
  };
}

describe("Basic verification (single source)", () => {
  it("passes and verifies when the source data matches", async () => {
    const run = await runVerification({
      level: "BASIC",
      sources: ["CIN"],
      inputs: { companyName: "Acme Technologies", cin: "U72900KA2018PTC112233" },
      scenario: "pass",
    });
    expect(run.verdict).toBe("VERIFIED");
    expect(run.sourceExecutions.every((e) => e.status === "passed")).toBe(true);
  });

  it("fails when the name mismatches", async () => {
    const run = await runVerification({
      level: "BASIC",
      sources: ["CIN"],
      inputs: { companyName: "Acme Technologies", cin: "U72900KA2018PTC112233" },
      scenario: "name_mismatch",
    });
    expect(run.verdict).toBe("NOT_VERIFIED");
  });

  it("still creates a corporate when verification fails", async () => {
    const run = await runVerification({
      level: "BASIC",
      sources: ["CIN"],
      inputs: { companyName: "Acme Technologies", cin: "U72900KA2018PTC112233" },
      scenario: "fail",
    });
    const corp = createCorporateFromRun("BASIC", ["CIN"], "Acme Technologies", run);
    expect(corp.id).toBeTruthy();
    expect(corp.verificationStatus).toBe("Not Verified");
  });
});

describe("Extra verification (two sources, PAN + CIN)", () => {
  it("evaluates direct linkage plus name parity and verifies on pass", async () => {
    const run = await runVerification({
      level: "EXTRA",
      sources: ["PAN", "CIN"],
      inputs: { companyName: "Acme Technologies", pan: "AABCU9603R", cin: "U72900KA2018PTC112233" },
      scenario: "pass",
    });
    expect(run.verdict).toBe("VERIFIED");
    const linkageCheck = run.checkResults.find((c) => c.type === "LINKAGE");
    expect(linkageCheck?.status).toBe("PASS");
  });

  it("handles PAN returning multiple CINs by matching the entered CIN", async () => {
    const run = await runVerification({
      level: "EXTRA",
      sources: ["PAN", "CIN"],
      inputs: { companyName: "Acme Technologies", pan: "AABCU9603R", cin: "U72900KA2018PTC112233" },
      scenario: "multiple_cins",
    });
    const panExec = run.sourceExecutions.find((e) => e.apiType === "pan-to-cin");
    expect(panExec?.linkedCandidates?.length).toBe(2);
    const linkageCheck = run.checkResults.find((c) => c.type === "LINKAGE");
    expect(linkageCheck?.status).toBe("PASS");
  });

  it("fails linkage when the entered CIN is not among PAN-linked CINs", async () => {
    const run = await runVerification({
      level: "EXTRA",
      sources: ["PAN", "CIN"],
      inputs: { companyName: "Acme Technologies", pan: "AABCU9603R", cin: "U11111KA2000PTC999999" },
      scenario: "multiple_cins",
    });
    const linkageCheck = run.checkResults.find((c) => c.type === "LINKAGE");
    expect(linkageCheck?.status).toBe("FAIL");
  });
});

describe("Build Custom verification (five sources)", () => {
  it("generates a non-empty check set for all five sources", () => {
    const checks = generateChecksForSources("CUSTOM", ["PAN", "CIN", "GST", "EPFO", "UDYAM"]);
    expect(checks.length).toBeGreaterThan(0);
  });

  it("passes across every source when scenario is pass", async () => {
    const run = await runVerification({
      level: "CUSTOM",
      sources: ["PAN", "CIN", "GST", "EPFO", "UDYAM"],
      inputs: {
        companyName: "Acme Technologies",
        pan: "AABCU9603R",
        cin: "U72900KA2018PTC112233",
        gstin: "29AABCU9603R1Z2",
        epfoId: "KDMAL1234567000",
        udyamNumber: "UDYAM-KA-03-0012345",
      },
      scenario: "pass",
    });
    expect(run.verdict).toBe("VERIFIED");
    expect(run.executionStatus).toBe("COMPLETED");
  });

  it("is not verified when a mandatory source is cancelled", async () => {
    const run = await runVerification({
      level: "CUSTOM",
      sources: ["PAN", "CIN", "GST", "EPFO", "UDYAM"],
      inputs: {
        companyName: "Acme Technologies",
        pan: "AABCU9603R",
        cin: "U72900KA2018PTC112233",
        gstin: "29AABCU9603R1Z2",
        epfoId: "KDMAL1234567000",
        udyamNumber: "UDYAM-KA-03-0012345",
      },
      scenario: "cancelled_gst",
    });
    expect(run.verdict).toBe("NOT_VERIFIED");
  });
});

describe("Re-verification", () => {
  it("can be run a second time for the same corporate and produce an independent run", async () => {
    const first = await runVerification({
      level: "BASIC",
      sources: ["CIN"],
      inputs: { companyName: "Acme Technologies", cin: "U72900KA2018PTC112233" },
      scenario: "fail",
    });
    expect(first.verdict).toBe("NOT_VERIFIED");

    const second = await runVerification({
      level: "BASIC",
      sources: ["CIN"],
      inputs: { companyName: "Acme Technologies", cin: "U72900KA2018PTC112233" },
      scenario: "pass",
    });
    expect(second.verdict).toBe("VERIFIED");
    expect(second.id).not.toBe(first.id);
  });
});

describe("API failure handling", () => {
  it("marks the corporate creatable even when the source times out", async () => {
    const run = await runVerification({
      level: "BASIC",
      sources: ["CIN"],
      inputs: { companyName: "Acme Technologies", cin: "U72900KA2018PTC112233" },
      scenario: "api_timeout",
    });
    expect(run.sourceExecutions[0].status).toBe("failed");
    expect(run.sourceExecutions[0].error?.type).toBe("TIMEOUT");
    const corp = createCorporateFromRun("BASIC", ["CIN"], "Acme Technologies", run);
    expect(corp.id).toBeTruthy();
    expect(run.verdict).toBe("NOT_VERIFIED");
  });

  it("marks no_record_found distinctly from a generic failure", async () => {
    const run = await runVerification({
      level: "BASIC",
      sources: ["CIN"],
      inputs: { companyName: "Acme Technologies", cin: "U00000KA0000PTC000000" },
      scenario: "no_record_found",
    });
    expect(run.sourceExecutions[0].status).toBe("no_record_found");
  });
});

describe("flow generation sanity", () => {
  it("Basic/Extra/Custom check generators never throw for common source combinations", () => {
    expect(() => generateChecksForSources("BASIC", ["GST"])).not.toThrow();
    expect(() => generateChecksForSources("EXTRA", ["GST", "UDYAM"])).not.toThrow();
    expect(() => generateChecksForSources("CUSTOM", ["CIN", "EPFO", "UDYAM"])).not.toThrow();
  });
});

// ---------------------------------------------------------------------------
// Settings → Verification Checks: per-check enable/disable overrides.
//
// Every check that survives the checkOverrides filter is mandatory for the
// verdict (no "enabled but optional" state), and a disabled check must be
// excluded from the run entirely — not executed/evaluated, not shown in
// checkResults, and never able to affect the verdict either way.
// ---------------------------------------------------------------------------
describe("checkOverrides — Basic (single source)", () => {
  const BASIC_NAME_LABEL = "User company name vs CIN name";

  it("an enabled check that fails blocks Verified", async () => {
    const run = await runVerification({
      level: "BASIC",
      sources: ["CIN"],
      inputs: { companyName: "Acme Technologies", cin: "U72900KA2018PTC112233" },
      scenario: "name_mismatch",
    });
    expect(run.verdict).toBe("NOT_VERIFIED");
    expect(run.checkResults.find((c) => c.type === "NAME_PARITY")?.status).toBe("FAIL");
  });

  it("disabling the failing check excludes it entirely and flips the verdict to Verified", async () => {
    const run = await runVerification({
      level: "BASIC",
      sources: ["CIN"],
      inputs: { companyName: "Acme Technologies", cin: "U72900KA2018PTC112233" },
      scenario: "name_mismatch",
      checkOverrides: { [BASIC_NAME_LABEL]: false },
    });
    expect(run.verdict).toBe("VERIFIED");
    // The disabled check must not appear anywhere in the run's results.
    expect(run.checkResults.some((c) => c.type === "NAME_PARITY")).toBe(false);
  });

  it("re-enabling the check restores Not Verified for a genuinely failing case", async () => {
    const run = await runVerification({
      level: "BASIC",
      sources: ["CIN"],
      inputs: { companyName: "Acme Technologies", cin: "U72900KA2018PTC112233" },
      scenario: "name_mismatch",
      checkOverrides: { [BASIC_NAME_LABEL]: true },
    });
    expect(run.verdict).toBe("NOT_VERIFIED");
    expect(run.checkResults.some((c) => c.type === "NAME_PARITY")).toBe(true);
  });
});

describe("checkOverrides — Extra (two sources)", () => {
  const LINKAGE_LABEL = "Direct linkage: PAN vs CIN";

  it("a failing non-mandatory-by-default check (LINKAGE) blocks Verified once enabled checks are all mandatory", async () => {
    const run = await runVerification({
      level: "EXTRA",
      sources: ["PAN", "CIN"],
      inputs: { companyName: "Acme Technologies", pan: "AABCU9603R", cin: "U11111KA2000PTC999999" },
      scenario: "multiple_cins",
    });
    expect(run.verdict).toBe("NOT_VERIFIED");
    expect(run.checkResults.find((c) => c.type === "LINKAGE")?.status).toBe("FAIL");
  });

  it("disabling that check excludes it from the run and the verdict becomes Verified", async () => {
    const run = await runVerification({
      level: "EXTRA",
      sources: ["PAN", "CIN"],
      inputs: { companyName: "Acme Technologies", pan: "AABCU9603R", cin: "U11111KA2000PTC999999" },
      scenario: "multiple_cins",
      checkOverrides: { [LINKAGE_LABEL]: false },
    });
    expect(run.verdict).toBe("VERIFIED");
    expect(run.checkResults.some((c) => c.type === "LINKAGE")).toBe(false);
  });

  it("re-enabling it makes the same input genuinely Not Verified again", async () => {
    const run = await runVerification({
      level: "EXTRA",
      sources: ["PAN", "CIN"],
      inputs: { companyName: "Acme Technologies", pan: "AABCU9603R", cin: "U11111KA2000PTC999999" },
      scenario: "multiple_cins",
      checkOverrides: { [LINKAGE_LABEL]: true },
    });
    expect(run.verdict).toBe("NOT_VERIFIED");
    expect(run.checkResults.find((c) => c.type === "LINKAGE")?.status).toBe("FAIL");
  });
});

describe("checkOverrides — Build Custom (three sources, the 'most intricate' case)", () => {
  const CIN_EPFO_ADDRESS_LABEL = "Address parity: CIN vs EPFO";
  const customInputs = {
    companyName: "Acme Technologies",
    cin: "U72900KA2018PTC112233",
    gstin: "29AABCU9603R1Z2",
    epfoId: "KDMAL1234567000",
  };

  it("passes with every cross-source parity check enabled when all three sources genuinely match", async () => {
    const run = await runVerification({
      level: "CUSTOM",
      sources: ["CIN", "GST", "EPFO"],
      inputs: customInputs,
      scenario: "pass",
    });
    expect(run.verdict).toBe("VERIFIED");
    expect(run.checkResults.some((c) => c.status === "FAIL")).toBe(false);
  });

  it("an enabled cross-source ADDRESS_PARITY check failing blocks Verified", async () => {
    const run = await runVerification({
      level: "CUSTOM",
      sources: ["CIN", "GST", "EPFO"],
      inputs: customInputs,
      scenario: "address_mismatch",
    });
    expect(run.verdict).toBe("NOT_VERIFIED");
    expect(
      run.checkResults.some(
        (c) =>
          c.type === "ADDRESS_PARITY" &&
          c.status === "FAIL" &&
          c.sources.includes("CIN") &&
          c.sources.includes("EPFO"),
      ),
    ).toBe(true);
  });

  it("disabling just that one check excludes it from the run and the verdict becomes Verified", async () => {
    const run = await runVerification({
      level: "CUSTOM",
      sources: ["CIN", "GST", "EPFO"],
      inputs: customInputs,
      scenario: "address_mismatch",
      checkOverrides: { [CIN_EPFO_ADDRESS_LABEL]: false },
    });
    expect(run.verdict).toBe("VERIFIED");
    expect(
      run.checkResults.some(
        (c) =>
          c.type === "ADDRESS_PARITY" && c.sources.includes("CIN") && c.sources.includes("EPFO"),
      ),
    ).toBe(false);
  });

  it("re-enabling it makes the same scenario genuinely Not Verified again", async () => {
    const run = await runVerification({
      level: "CUSTOM",
      sources: ["CIN", "GST", "EPFO"],
      inputs: customInputs,
      scenario: "address_mismatch",
      checkOverrides: { [CIN_EPFO_ADDRESS_LABEL]: true },
    });
    expect(run.verdict).toBe("NOT_VERIFIED");
  });
});
