import type { PrototypeScenario } from "../types";

/** Raw shape of the `udyam-registration-details-with-certificate-v2` response, per spec section 13.7. */
export interface UdyamV2Response {
  endUserId: string;
  response: {
    udyamRegistrationNumber: string;
    nameOfEnterprise: string;
    organisationType: string;
    gender: string;
    dateOfIncorporation: string;
    majorActivity: string;
    socialCategory: string;
    dateOfCommencementOfProductionBusiness: string;
    enterpriseType: Array<{
      sno: string;
      classificationYear: string;
      enterpriseType: string;
      classificationDate: string;
    }>;
    unitPlantLocationsDetails: Array<{
      sn: string;
      unitName: string;
      flat: string;
      building: string;
      villageTown: string;
      block: string;
      road: string;
      city: string;
      pincode: string;
      state: string;
      district: string;
    }>;
    officialAddressOfEnterprise: {
      flatDoorBlockNo: string;
      nameOfPremisesBuilding: string;
      villageTown: string;
      block: string;
      roadStreetLane: string;
      city: string;
      state: string;
      pincode: string;
      district: string;
      mobile: string;
      email: string;
    };
    nationalIndustryClassificationCodes: Array<{
      sno: string;
      nic2Digit: string;
      nic4Digit: string;
      nic5Digit: string;
      activity: string;
      date: string;
    }>;
    dic: string;
    msmeDfo: string;
    dateOfUdyamRegistration: string;
    isCancelled: boolean;
    file: string | null;
  };
  applicationId: string;
  status: {
    statusCode: number;
    statusMessage: string;
    input: Record<string, string>;
    timestamp: string;
  };
}

export function buildUdyamV2Response(
  input: { udyamNumber: string; companyName: string },
  scenario: PrototypeScenario,
): UdyamV2Response {
  const nameMismatch = scenario === "fail" || scenario === "name_mismatch";
  const partial = scenario === "partial_match";
  const nameOfEnterprise = nameMismatch
    ? `M/S ${input.companyName} Enterprises Pvt Ltd Unrelated`
    : partial
      ? `M/S ${input.companyName} Group`
      : `M/S ${input.companyName.toUpperCase()}`;

  const cancelled = scenario === "fail" || scenario === "cancelled_udyam";
  const addressMismatch = scenario === "fail" || scenario === "address_mismatch";
  const missingOptional = scenario === "missing_optional_data";
  const certificateUnavailable = missingOptional;

  return {
    endUserId: "test",
    response: {
      udyamRegistrationNumber: input.udyamNumber,
      nameOfEnterprise,
      organisationType: "Private Limited Company",
      gender: "OTHERS",
      dateOfIncorporation: "14-03-2018",
      majorActivity: "SERVICES",
      socialCategory: "General",
      dateOfCommencementOfProductionBusiness: "14-03-2018",
      enterpriseType: [
        {
          sno: "1",
          classificationYear: "2025-26",
          enterpriseType: "Micro",
          classificationDate: "01-04-2025",
        },
      ],
      unitPlantLocationsDetails: [
        {
          sn: "1",
          unitName: `M/S ${input.companyName.toUpperCase()}`,
          flat: "OFFICE NO 3",
          building: "BUSINESS PARK",
          villageTown: "MG ROAD",
          block: "BENGALURU",
          road: "MG ROAD",
          city: "BENGALURU",
          pincode: "560001",
          state: "KARNATAKA",
          district: "BENGALURU",
        },
      ],
      officialAddressOfEnterprise: {
        flatDoorBlockNo: addressMismatch ? "FLOOR 3" : "OFFICE NO 3",
        nameOfPremisesBuilding: addressMismatch ? "VASWANI CHAMBERS" : "BUSINESS PARK",
        villageTown: addressMismatch ? "MUMBAI" : "MG ROAD",
        block: addressMismatch ? "PLOT-1" : "BENGALURU",
        roadStreetLane: addressMismatch ? "DR ANNIE BESANT ROAD" : "MG ROAD",
        city: addressMismatch ? "MUMBAI" : "BENGALURU",
        state: addressMismatch ? "MAHARASHTRA" : "KARNATAKA",
        pincode: addressMismatch ? "400030" : "560001",
        district: addressMismatch ? "MUMBAI" : "BENGALURU",
        mobile: "9880942767",
        email: "info@example.com",
      },
      nationalIndustryClassificationCodes: missingOptional
        ? []
        : [
            {
              sno: "1",
              nic2Digit: "63 - Information service activities",
              nic4Digit: "6399 - Other information service activities n.e.c.",
              nic5Digit: "63999 - Other information service activities n.e.c.",
              activity: "Services",
              date: "14-03-2018",
            },
          ],
      dic: "BENGALURU",
      msmeDfo: "BENGALURU",
      dateOfUdyamRegistration: "14-03-2018",
      isCancelled: cancelled,
      file: certificateUnavailable ? null : "https://example.com/udyam-certificate.pdf",
    },
    applicationId: crypto.randomUUID(),
    status: {
      statusCode: 200,
      statusMessage: "Request Processed Successfully",
      input: { udyamNumber: input.udyamNumber },
      timestamp: new Date().toISOString(),
    },
  };
}
