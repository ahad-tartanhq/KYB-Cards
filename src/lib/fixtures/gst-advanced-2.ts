import type { PrototypeScenario } from "../types";

/** Raw shape of the `gst-advanced-2` (GST Advanced) response, per spec section 13.4. */
export interface GstAdvancedResponse {
  status: number;
  response: {
    AdministrativeOffice: string;
    AnnualAggregateTurnover: string;
    ConstitutionOfBusiness: string;
    "Date of Cancellation": string;
    "Date of registration": string;
    "GSTIN / UIN Status": string;
    "GSTIN/ UIN": string;
    GrossTotalIncome: string;
    "Legal Name of Business": string;
    NatureOfBusinessActivities: string;
    NatureOfCoreBusinessActivity: string;
    "Taxpayer Type": string;
    "Trade Name": string;
    WhetherAadhaarAuthenticated: string;
    "WhetherE-KYCVerified": string;
    field_visit_conducted: string;
    filingData: Record<
      string,
      Array<{
        DateOfFiling: string;
        FinancialYear: string;
        ModeOfFiling: string;
        ReturnType: string;
        Status: string;
        TaxPeriod: string;
      }>
    >;
    goods_n_service: { goods: unknown; services: Array<{ description: string; sac_code: string }> };
    placeOfBusinessData: Array<{
      address: string;
      contact_details: string;
      nature_of_business_activities: string;
      type: string;
    }>;
    proprietor_name: string[];
  };
  applicationId: string;
  endUserId: string;
}

export function buildGstAdvancedResponse(
  input: { gstin: string; companyName: string },
  scenario: PrototypeScenario,
): GstAdvancedResponse {
  const nameMismatch = scenario === "fail" || scenario === "name_mismatch";
  const partial = scenario === "partial_match";
  const legalName = nameMismatch
    ? `${input.companyName} Enterprises Pvt Ltd Unrelated`
    : partial
      ? `${input.companyName} Group`
      : input.companyName.toUpperCase();

  const cancelled = scenario === "fail" || scenario === "cancelled_gst";
  const addressMismatch = scenario === "fail" || scenario === "address_mismatch";
  const missingOptional = scenario === "missing_optional_data";

  return {
    status: 1,
    response: {
      AdministrativeOffice: "State - CBIC, Zone - BENGALURU",
      AnnualAggregateTurnover: "Slab: Rs. 1.5 Cr. to 5 Cr.",
      ConstitutionOfBusiness: "Private Limited Company",
      "Date of Cancellation": cancelled ? "15/01/2024" : "NA",
      "Date of registration": "21/06/2021",
      "GSTIN / UIN Status": cancelled ? "Cancelled" : "Active",
      "GSTIN/ UIN": input.gstin,
      GrossTotalIncome: "Not Available",
      "Legal Name of Business": legalName,
      NatureOfBusinessActivities: missingOptional ? "" : "Supplier of Services",
      NatureOfCoreBusinessActivity: missingOptional ? "" : "Service Provider and Others",
      "Taxpayer Type": "Regular",
      "Trade Name": legalName,
      WhetherAadhaarAuthenticated: "Yes",
      "WhetherE-KYCVerified": "Not Applicable",
      field_visit_conducted: "No",
      filingData: {
        GSTR1: [
          {
            DateOfFiling: "19/06/2025",
            FinancialYear: "2024-2025",
            ModeOfFiling: "ONLINE",
            ReturnType: "GSTR1",
            Status: cancelled ? "Not Filed" : "Filed",
            TaxPeriod: "March",
          },
        ],
        GSTR3B: [
          {
            DateOfFiling: "25/06/2025",
            FinancialYear: "2024-2025",
            ModeOfFiling: "ONLINE",
            ReturnType: "GSTR3B",
            Status: cancelled ? "Not Filed" : "Filed",
            TaxPeriod: "March",
          },
        ],
      },
      goods_n_service: {
        goods: null,
        services: [
          {
            description: "Information technology consulting and support services",
            sac_code: "998313",
          },
          {
            description: "Information technology design and development services",
            sac_code: "998314",
          },
        ],
      },
      placeOfBusinessData: [
        {
          address: addressMismatch
            ? "FLOOR-3, VASWANI CHAMBERS, DR ANNIE BESANT ROAD, MUMBAI, MAHARASHTRA, 400030"
            : "12 BUSINESS PARK, MG ROAD, BENGALURU, KARNATAKA, 560001",
          contact_details: "9880942767,gstspds@example.com",
          nature_of_business_activities: "Supplier of Services",
          type: "Principal",
        },
      ],
      proprietor_name: [],
    },
    applicationId: crypto.randomUUID(),
    endUserId: "test",
  };
}
