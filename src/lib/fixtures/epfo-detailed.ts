import type { PrototypeScenario } from "../types";

/** Raw shape of the `epfo-detailed` response, per spec section 13.6. */
export interface EpfoDetailedResponse {
  endUserId: string;
  response: {
    establishmentId: string;
    establishmentName: string;
    validityStatus: {
      establishmentStatus: string;
      registrationStatusOnEcrPortal: string;
      postCoverageStatus: string;
    };
    establishmentStatus: {
      exemptionStatus: string;
      workingStatus: string;
      coverageSection: string;
      actionableStatus: string;
      dateOfCoverage: string;
    };
    establishmentDetails: {
      panStatus: string;
      sectionApplicable: string;
      primaryBusinessActivity: string;
      ownershipType: string;
      dateOfSetupOfEstablishment: string;
      pincode: string;
      city: string;
      district: string;
      state: string;
      country: string;
      epfoOfficeName: string;
      address: string;
      splitAddress: {
        district: string[];
        state: [string, string][];
        city: string[];
        pincode: string;
        country: string[];
        addressLine: string;
      };
    };
    pfPaymentDetails: Array<{
      trrn: string;
      dateOfCredit: string;
      amount: string;
      wageMonth: string;
      noOfEmployee: string;
      ecr: string;
    }>;
  };
  applicationId: string;
  status: { statusCode: number; statusMessage: string };
}

export function buildEpfoDetailedResponse(
  input: { establishmentId: string; companyName: string },
  scenario: PrototypeScenario,
): EpfoDetailedResponse {
  const nameMismatch = scenario === "fail" || scenario === "name_mismatch";
  const partial = scenario === "partial_match";
  const establishmentName = nameMismatch
    ? `${input.companyName} Enterprises Pvt Ltd Unrelated`
    : partial
      ? `${input.companyName} Group`
      : input.companyName.toUpperCase();

  const notLive = scenario === "fail" || scenario === "epfo_not_live";
  const addressMismatch = scenario === "fail" || scenario === "address_mismatch";
  const missingOptional = scenario === "missing_optional_data";

  return {
    endUserId: "test",
    response: {
      establishmentId: input.establishmentId,
      establishmentName,
      validityStatus: {
        establishmentStatus: "CODE NO ALLOTTED WAS AFTER ONLINE REGISTRATION STARTED",
        registrationStatusOnEcrPortal: "PERMANENT LOGIN CREATED BY OWNER ON ECR PORTAL",
        postCoverageStatus: "",
      },
      establishmentStatus: {
        exemptionStatus: "PF: UNEXEMPTED, PENSION: UNEXEMPTED, EDLI: UNEXEMPTED",
        workingStatus: notLive ? "NOT LIVE ESTABLISHMENT" : "LIVE ESTABLISHMENT",
        coverageSection: "0001(3)(B",
        actionableStatus: notLive ? "NON ACTIONABLE ESTABLISHMENT" : "ACTIONABLE ESTABLISHMENT",
        dateOfCoverage: "15/12/2021",
      },
      establishmentDetails: {
        panStatus: "VERIFIED",
        sectionApplicable: "OTHER ESTABLISHMENTS IN WHICH EMPLOYING 20 OR MORE PERSONS",
        primaryBusinessActivity: missingOptional ? "" : "INFORMATION TECHNOLOGY SERVICES",
        ownershipType: "PRIVATE LIMITED COMPANY",
        dateOfSetupOfEstablishment: missingOptional ? "" : "15/03/2018",
        pincode: addressMismatch ? "400708" : "560001",
        city: addressMismatch ? "DIGHA" : "BENGALURU",
        district: addressMismatch ? "THANE" : "BENGALURU",
        state: addressMismatch ? "MAHARASHTRA" : "KARNATAKA",
        country: "INDIA",
        epfoOfficeName: "BENGALURU",
        address: addressMismatch
          ? "FLAT NO C 1504, GREENWORLD, NAVI MUMBAI"
          : "12 BUSINESS PARK, MG ROAD, BENGALURU",
        splitAddress: {
          district: [addressMismatch ? "THANE" : "BENGALURU"],
          state: [[addressMismatch ? "MAHARASHTRA" : "KARNATAKA", addressMismatch ? "MH" : "KA"]],
          city: [addressMismatch ? "DIGHA" : "BENGALURU"],
          pincode: addressMismatch ? "400708" : "560001",
          country: ["IN", "IND", "INDIA"],
          addressLine: addressMismatch
            ? "FLAT NO C 1504, GREENWORLD, NAVI MUMBAI"
            : "12 BUSINESS PARK, MG ROAD",
        },
      },
      pfPaymentDetails: [
        {
          trrn: "319230700001",
          dateOfCredit: "10-JUNE-2023 13:09:53",
          amount: "1,20,000",
          wageMonth: "JUN-23",
          noOfEmployee: "22",
          ecr: "YES",
        },
      ],
    },
    applicationId: crypto.randomUUID(),
    status: { statusCode: 200, statusMessage: "EPFO Verification (Advanced) Request Processed" },
  };
}
