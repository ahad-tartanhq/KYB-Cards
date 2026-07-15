// ---------------------------------------------------------------------------
// verificationService — mock HyperVerify API adapters.
// ---------------------------------------------------------------------------
// Each `run*` method simulates the corresponding HyperVerify endpoint call
// (POST {{host}}/aphrodite/external/v1/verification, category
// "employer-profiling", type = the API's `type` field). In this prototype
// there is no real backend, so these functions synthesize a response shaped
// exactly like the spec's representative samples (see src/lib/fixtures/*),
// mutated according to the selected PrototypeScenario so the UI can be
// exercised against every documented failure mode.

import type { PrototypeScenario, SourceFailureType } from "./types";
import { buildCinAdvancedResponse, type CinAdvancedResponse } from "./fixtures/cin-advanced";
import { buildPanToCinResponse, type PanToCinResponse } from "./fixtures/pan-to-cin";
import { buildGstAdvancedResponse, type GstAdvancedResponse } from "./fixtures/gst-advanced-2";
import { buildPanToGstResponse, type PanToGstResponse } from "./fixtures/pan-gst-advanced-l2";
import { buildEpfoDetailedResponse, type EpfoDetailedResponse } from "./fixtures/epfo-detailed";
import { buildUdyamV2Response, type UdyamV2Response } from "./fixtures/udyam-v2";

export class ApiFailureError extends Error {
  constructor(
    public type: SourceFailureType,
    message: string,
  ) {
    super(message);
    this.name = "ApiFailureError";
  }
}

/**
 * Scenarios that should cause the underlying API call to fail outright
 * (rather than succeed with different evidence). These are checked before a
 * fixture is generated. `no_record_found` is handled per-adapter because it
 * is meaningful on record-lookup APIs but not always applicable.
 */
function maybeThrowGenericFailure(scenario: PrototypeScenario): void {
  if (scenario === "api_timeout")
    throw new ApiFailureError("TIMEOUT", "Request timed out waiting for upstream response.");
  if (scenario === "api_4xx")
    throw new ApiFailureError("HTTP_4XX", "Invalid identifier or unauthorized request.");
  if (scenario === "api_5xx")
    throw new ApiFailureError("HTTP_5XX", "Upstream service returned a server error.");
}

async function simulateLatency(): Promise<void> {
  await new Promise((r) => setTimeout(r, 250 + Math.random() * 250));
}

export interface VerificationServiceInput {
  companyName: string;
  pan?: string;
  cin?: string;
  gstin?: string;
  epfoId?: string;
  udyamNumber?: string;
}

export const verificationService = {
  async runCIN(
    input: VerificationServiceInput,
    scenario: PrototypeScenario,
  ): Promise<CinAdvancedResponse> {
    await simulateLatency();
    maybeThrowGenericFailure(scenario);
    if (scenario === "no_record_found")
      throw new ApiFailureError("NOT_FOUND", "No CIN record found for the supplied number.");
    return buildCinAdvancedResponse(
      { cin: input.cin || "U72900KA2018PTC112233", companyName: input.companyName, pan: input.pan },
      scenario,
    );
  },

  async runPANToCIN(
    input: VerificationServiceInput,
    scenario: PrototypeScenario,
  ): Promise<PanToCinResponse> {
    await simulateLatency();
    maybeThrowGenericFailure(scenario);
    if (scenario === "no_record_found") {
      return {
        endUserId: "test",
        response: { cin_details: [] },
        applicationId: crypto.randomUUID(),
        status: {
          input: { pan_number: input.pan || "" },
          statusCode: 200,
          statusMessage: "CIN Details Request Processed",
          timestamp: new Date().toISOString(),
        },
      };
    }
    return buildPanToCinResponse(
      { pan: input.pan || "AABCU9603R", companyName: input.companyName, cin: input.cin },
      scenario,
    );
  },

  async runGST(
    input: VerificationServiceInput,
    scenario: PrototypeScenario,
  ): Promise<GstAdvancedResponse> {
    await simulateLatency();
    maybeThrowGenericFailure(scenario);
    if (scenario === "no_record_found")
      throw new ApiFailureError("NOT_FOUND", "No GST record found for the supplied GSTIN.");
    return buildGstAdvancedResponse(
      { gstin: input.gstin || "29AABCU9603R1Z2", companyName: input.companyName },
      scenario,
    );
  },

  async runPANToGST(
    input: VerificationServiceInput,
    scenario: PrototypeScenario,
  ): Promise<PanToGstResponse> {
    await simulateLatency();
    maybeThrowGenericFailure(scenario);
    if (scenario === "no_record_found") {
      return {
        endUserId: "test",
        response: { code: 200, gstListAdvanced: [], message: "No records found" },
        applicationId: crypto.randomUUID(),
        status: {
          input: { panNumber: input.pan || "" },
          statusCode: 200,
          statusMessage: "PAN to GSTIN Details Request Processed",
          timestamp: new Date().toISOString(),
        },
      };
    }
    return buildPanToGstResponse(
      { pan: input.pan || "AABCU9603R", companyName: input.companyName, gstin: input.gstin },
      scenario,
    );
  },

  async runEPFO(
    input: VerificationServiceInput,
    scenario: PrototypeScenario,
  ): Promise<EpfoDetailedResponse> {
    await simulateLatency();
    maybeThrowGenericFailure(scenario);
    if (scenario === "no_record_found")
      throw new ApiFailureError("NOT_FOUND", "No EPFO establishment found for the supplied ID.");
    return buildEpfoDetailedResponse(
      { establishmentId: input.epfoId || "KDMAL1234567000", companyName: input.companyName },
      scenario,
    );
  },

  async runUDYAM(
    input: VerificationServiceInput,
    scenario: PrototypeScenario,
  ): Promise<UdyamV2Response> {
    await simulateLatency();
    maybeThrowGenericFailure(scenario);
    if (scenario === "no_record_found")
      throw new ApiFailureError(
        "NOT_FOUND",
        "No UDYAM registration found for the supplied number.",
      );
    return buildUdyamV2Response(
      { udyamNumber: input.udyamNumber || "UDYAM-KA-03-0012345", companyName: input.companyName },
      scenario,
    );
  },
};
