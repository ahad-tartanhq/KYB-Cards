import type { PrototypeScenario } from "../types";

/** Raw shape of the `pan-to-cin` response, per spec section 13.3. */
export interface PanToCinResponse {
  endUserId: string;
  response: { cin_details: Array<{ cin: string; entity_name: string }> };
  applicationId: string;
  status: {
    input: Record<string, string>;
    statusCode: number;
    statusMessage: string;
    timestamp: string;
  };
}

export function buildPanToCinResponse(
  input: { pan: string; companyName: string; cin?: string },
  scenario: PrototypeScenario,
): PanToCinResponse {
  const nameMismatch = scenario === "fail" || scenario === "name_mismatch";
  const partial = scenario === "partial_match";
  const entityName = nameMismatch
    ? `${input.companyName} Enterprises Pvt Ltd Unrelated`
    : partial
      ? `${input.companyName} Group`
      : input.companyName.toUpperCase();

  const primaryCin = input.cin || "U72900KA2018PTC112233";

  if (scenario === "multiple_cins") {
    // Fixed, entered-identifier-independent list: multiple genuinely different
    // registry entries were found, which may or may not include what the user typed.
    return {
      endUserId: "test",
      response: {
        cin_details: [
          { cin: "U72900KA2018PTC112233", entity_name: entityName },
          {
            cin: "U55101KA2015PTC998877",
            entity_name: `${input.companyName} Holdings Private Limited`,
          },
        ],
      },
      applicationId: crypto.randomUUID(),
      status: {
        input: { pan_number: input.pan },
        statusCode: 200,
        statusMessage: "CIN Details Request Processed",
        timestamp: new Date().toISOString(),
      },
    };
  }

  return {
    endUserId: "test",
    response: { cin_details: [{ cin: primaryCin, entity_name: entityName }] },
    applicationId: crypto.randomUUID(),
    status: {
      input: { pan_number: input.pan },
      statusCode: 200,
      statusMessage: "CIN Details Request Processed",
      timestamp: new Date().toISOString(),
    },
  };
}
