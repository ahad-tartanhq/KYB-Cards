import type { PrototypeScenario } from "../types";

/** Raw shape of the `cin-advanced` (CIN Detailed) response, per spec section 13.2. */
export interface CinAdvancedResponse {
  endUserId: string;
  response: {
    numberOfMembers: string;
    subCategory: string;
    class: string;
    companyType: string;
    companyName: string;
    paidUpCapital: string;
    authorisedCapital: string;
    whetherListed: string;
    dateOfIncorporation: string;
    lastAgmDate: string;
    registrationNumber: string;
    registeredAddress: string;
    activeCompliance: string;
    suspendedAtStockExchange: string;
    balanceSheetDate: string;
    category: string;
    status: string;
    cin: string;
    rocOffice: string;
    countryOfIncorporation: string;
    descriptionOfMainDivision: string;
    addressOtherThanRegisteredOffice: string;
    emailId: string;
    splitAddress: {
      district: string[];
      state: [string, string][];
      city: string[];
      pincode: string;
      country: string[];
      addressLine: string;
    };
    natureOfBusiness: string;
    noOfDirectors: string;
    statusForEfiling: string;
    pan: string;
    directorDetails: Array<{
      din: string;
      designation: string;
      dateOfAppointment: string;
      name: string;
      whetherDscRegistered: string;
      otherDirectorships: { listOfCompanies: unknown[]; listOfLLPs: unknown[] };
    }>;
  };
  applicationId: string;
  status: {
    statusCode: number;
    statusMessage: string;
    transactionId: string;
    input: Record<string, string>;
    timestamp: string;
  };
}

export function buildCinAdvancedResponse(
  input: { cin: string; companyName: string; pan?: string },
  scenario: PrototypeScenario,
): CinAdvancedResponse {
  const nameMismatch = scenario === "fail" || scenario === "name_mismatch";
  const partial = scenario === "partial_match";
  const companyName = nameMismatch
    ? `${input.companyName} Enterprises Pvt Ltd Unrelated`
    : partial
      ? `${input.companyName} Group`
      : input.companyName.toUpperCase();

  const inactive = scenario === "fail" || scenario === "inactive_cin";
  const addressMismatch = scenario === "fail" || scenario === "address_mismatch";
  const missingOptional = scenario === "missing_optional_data";

  return {
    endUserId: "test",
    response: {
      numberOfMembers: "0",
      subCategory: "NON-GOVT COMPANY",
      class: "PRIVATE",
      companyType: "INDIAN COMPANY",
      companyName,
      paidUpCapital: "13897542750",
      authorisedCapital: "25000000000",
      whetherListed: "UNLISTED",
      dateOfIncorporation: missingOptional ? "" : "14/03/2018",
      lastAgmDate: "20/08/2021",
      registrationNumber: "112233",
      registeredAddress: addressMismatch
        ? "PLOT 45, INDUSTRIAL ESTATE, ANDHERI EAST MUMBAI MUMBAI MH 400069 IN"
        : "12 BUSINESS PARK, MG ROAD BENGALURU BENGALURU KA 560001 IN",
      activeCompliance: inactive ? "NON COMPLIANT" : "ACTIVE COMPLIANT",
      suspendedAtStockExchange: "",
      balanceSheetDate: "31/03/2021",
      category: "COMPANY LIMITED BY SHARES",
      status: inactive ? "STRIKE OFF" : "ACTIVE",
      cin: input.cin,
      rocOffice: "ROC-BANGALORE",
      countryOfIncorporation: "",
      descriptionOfMainDivision: "",
      addressOtherThanRegisteredOffice: "",
      emailId: "companysecretary@example.com",
      splitAddress: {
        district: ["BENGALURU"],
        state: [["KARNATAKA", "KA"]],
        city: ["BENGALURU"],
        pincode: addressMismatch ? "400069" : "560001",
        country: ["IN", "IND", "INDIA"],
        addressLine: addressMismatch
          ? "PLOT 45, INDUSTRIAL ESTATE, ANDHERI EAST"
          : "12 BUSINESS PARK, MG ROAD",
      },
      natureOfBusiness: missingOptional ? "" : "OTHER INFORMATION TECHNOLOGY SERVICES",
      noOfDirectors: "2",
      statusForEfiling: inactive ? "INACTIVE" : "ACTIVE",
      pan: input.pan || "AABCU9603R",
      directorDetails: [
        {
          din: "00109206",
          designation: "MANAGING DIRECTOR",
          dateOfAppointment: "31/07/2018",
          name: "SAMPLE DIRECTOR",
          whetherDscRegistered: "YES",
          otherDirectorships: { listOfCompanies: [], listOfLLPs: [] },
        },
      ],
    },
    applicationId: crypto.randomUUID(),
    status: {
      statusCode: 200,
      statusMessage: "CIN Verification (Advanced) Request Processed",
      transactionId: crypto.randomUUID(),
      input: { cinNumber: input.cin },
      timestamp: new Date().toISOString(),
    },
  };
}
