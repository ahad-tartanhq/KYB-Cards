import type { PrototypeScenario } from "../types";

/** Raw shape of the `pan-gst-advanced-l2` (PAN to GST) response, per spec section 13.5. */
export interface PanToGstResponse {
  endUserId: string;
  response: {
    code: number;
    gstListAdvanced: Array<{
      constitutionOfBusiness: string;
      currentFilingFrequency: string;
      dateOfCancellation: string;
      effectiveDateOfRegistration: string;
      einvoiceStatus: string;
      ekycVFlag?: string;
      filingStatus: string;
      gstin: string;
      legalNameOfBusiness: string;
      natureOfBusinessActivity: string;
      natureOfCoreBusinessActivity?: string;
      principalPlaceOfBusiness: string;
      sts: string;
      taxPayerType: string;
      tradeName: string;
    }>;
    message: string;
  };
  applicationId: string;
  status: {
    input: Record<string, string>;
    statusCode: number;
    statusMessage: string;
    timestamp: string;
  };
}

export function buildPanToGstResponse(
  input: { pan: string; companyName: string; gstin?: string },
  scenario: PrototypeScenario,
): PanToGstResponse {
  const nameMismatch = scenario === "fail" || scenario === "name_mismatch";
  const partial = scenario === "partial_match";
  const legalName = nameMismatch
    ? `${input.companyName} Enterprises Pvt Ltd Unrelated`
    : partial
      ? `${input.companyName} Group`
      : input.companyName.toUpperCase();
  const cancelled = scenario === "fail" || scenario === "cancelled_gst";
  const primaryGstin = input.gstin || "29AABCU9603R1Z2";

  const primary = {
    constitutionOfBusiness: "Private Limited Company",
    currentFilingFrequency: "Monthly",
    dateOfCancellation: cancelled ? "15/01/2024" : "",
    effectiveDateOfRegistration: "01/07/2017",
    einvoiceStatus: "Yes",
    ekycVFlag: "No",
    filingStatus: cancelled ? "Not Filed" : "Filed",
    gstin: primaryGstin,
    legalNameOfBusiness: legalName,
    natureOfBusinessActivity: "Supplier of Services",
    natureOfCoreBusinessActivity: "Service Provider and Others",
    principalPlaceOfBusiness: "Bengaluru, Karnataka, 560071",
    sts: cancelled ? "Cancelled" : "Active",
    taxPayerType: "Regular",
    tradeName: legalName,
  };

  const gstListAdvanced =
    scenario === "multiple_gstins"
      ? [
          primary,
          {
            ...primary,
            gstin: "07AABCU9603R2Z9",
            dateOfCancellation: "01/07/2020",
            sts: "Cancelled",
            filingStatus: "Not Filed",
            principalPlaceOfBusiness: "New Delhi, Delhi, 110091",
          },
        ]
      : [primary];

  return {
    endUserId: "test",
    response: { code: 200, gstListAdvanced, message: "Success" },
    applicationId: crypto.randomUUID(),
    status: {
      input: { panNumber: input.pan },
      statusCode: 200,
      statusMessage: "PAN to GSTIN Details Request Processed",
      timestamp: new Date().toISOString(),
    },
  };
}
