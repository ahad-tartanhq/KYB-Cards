// ---------------------------------------------------------------------------
// Canonical evidence normalization layer (spec section 6 / 14).
// ---------------------------------------------------------------------------
// Converts each source's raw HyperVerify response into the shared
// CanonicalEvidence shape so the comparison engine never has to know about
// source-specific field names.

import type {
  CanonicalAddress,
  CanonicalEntityType,
  CanonicalEvidence,
  CanonicalSourceStatus,
} from "./types";
import type { CinAdvancedResponse } from "./fixtures/cin-advanced";
import type { GstAdvancedResponse } from "./fixtures/gst-advanced-2";
import type { EpfoDetailedResponse } from "./fixtures/epfo-detailed";
import type { UdyamV2Response } from "./fixtures/udyam-v2";

/** DD/MM/YYYY or DD-MM-YYYY -> YYYY-MM-DD. Returns null for blank/unparseable input. */
export function parseIndianDate(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const m = raw.trim().match(/^(\d{2})[/-](\d{2})[/-](\d{4})$/);
  if (!m) return null;
  const [, dd, mm, yyyy] = m;
  return `${yyyy}-${mm}-${dd}`;
}

export function normalizeEntityType(raw: string | null | undefined): CanonicalEntityType | null {
  if (!raw) return null;
  const v = raw.trim().toUpperCase();
  if (v.includes("LLP") || v.includes("LIMITED LIABILITY PARTNERSHIP")) return "LLP";
  if (v.includes("PARTNERSHIP")) return "PARTNERSHIP";
  if (v.includes("PROPRIETOR")) return "PROPRIETORSHIP";
  if (v.includes("PRIVATE") || v.includes("PVT")) return "PRIVATE_LIMITED";
  if (v.includes("PUBLIC")) return "PUBLIC_LIMITED";
  return "UNKNOWN";
}

export function normalizeStatus(
  source: CanonicalEvidence["source"],
  raw: string | null | undefined,
): CanonicalSourceStatus {
  if (!raw) return "UNKNOWN";
  const v = raw.trim().toUpperCase();
  switch (source) {
    case "CIN":
      return v.includes("ACTIVE")
        ? "VALID"
        : v.includes("STRIKE") || v.includes("DORMANT") || v.includes("AMALGAMATED")
          ? "INVALID"
          : "REVIEW";
    case "GST":
      if (v === "ACTIVE") return "VALID";
      if (v === "CANCELLED") return "INVALID";
      if (v === "SUSPENDED") return "REVIEW";
      return "UNKNOWN";
    case "EPFO":
      return v.includes("LIVE") ? "VALID" : "INVALID";
    case "UDYAM":
      return v === "ACTIVE" ? "VALID" : v === "CANCELLED" ? "INVALID" : "UNKNOWN";
    default:
      return "UNKNOWN";
  }
}

function splitIndianAddress(
  addressLine: string,
  city: string,
  state: string,
  pincode: string,
  type: CanonicalAddress["type"],
): CanonicalAddress {
  return {
    type,
    raw: addressLine,
    city: city || undefined,
    state: state || undefined,
    pincode: pincode || undefined,
  };
}

export function evidenceFromCin(
  raw: CinAdvancedResponse,
  inputIdentifier: string,
  rawResponseReference: string,
): CanonicalEvidence {
  const r = raw.response;
  const sourceStatus = normalizeStatus("CIN", r.status);
  return {
    source: "CIN",
    apiType: "cin-advanced",
    inputIdentifier,
    returnedIdentifiers: {
      pan: r.pan || null,
      cin: r.cin || null,
      gstin: null,
      epfoId: null,
      udyamNumber: null,
    },
    names: { legalName: r.companyName || null, tradeName: null, otherNames: [] },
    addresses: [
      splitIndianAddress(
        r.splitAddress?.addressLine || r.registeredAddress,
        r.splitAddress?.city?.[0] || "",
        r.splitAddress?.state?.[0]?.[0] || "",
        r.splitAddress?.pincode || "",
        "registered",
      ),
    ],
    entityType: normalizeEntityType(r.companyType || r.class || r.category || r.subCategory),
    rawEntityType: r.companyType || r.class || null,
    dates: {
      incorporation: parseIndianDate(r.dateOfIncorporation),
      registration: null,
      setup: null,
      coverage: null,
      commencement: null,
    },
    activities: r.natureOfBusiness ? [r.natureOfBusiness] : [],
    statuses: {
      sourceStatus,
      rawSourceStatus: r.status || null,
      // `statusForEfiling` is an ACTIVE/INACTIVE e-filing eligibility flag, not
      // a Filed/Not-Filed return status — CIN Detailed doesn't expose genuine
      // return-filing data, so leave filingStatus unset (FILING_STATUS
      // evaluates to UNAVAILABLE for CIN rather than a false FAIL).
      complianceStatus: r.activeCompliance || null,
    },
    evidence: { directors: r.directorDetails },
    rawResponseReference,
  };
}

export function evidenceFromGst(
  raw: GstAdvancedResponse,
  inputIdentifier: string,
  rawResponseReference: string,
): CanonicalEvidence {
  const r = raw.response;
  const principal =
    r.placeOfBusinessData?.find((p) => p.type === "Principal") || r.placeOfBusinessData?.[0];
  const sourceStatus = normalizeStatus("GST", r["GSTIN / UIN Status"]);
  return {
    source: "GST",
    apiType: "gst-advanced-2",
    inputIdentifier,
    returnedIdentifiers: {
      pan: null,
      cin: null,
      gstin: r["GSTIN/ UIN"] || null,
      epfoId: null,
      udyamNumber: null,
    },
    names: {
      legalName: r["Legal Name of Business"] || null,
      tradeName: r["Trade Name"] || null,
      otherNames: [],
    },
    addresses: principal ? [{ type: "principal", raw: principal.address }] : [],
    entityType: normalizeEntityType(r.ConstitutionOfBusiness),
    rawEntityType: r.ConstitutionOfBusiness || null,
    dates: {
      incorporation: null,
      registration: parseIndianDate(r["Date of registration"]),
      setup: null,
      coverage: null,
      commencement: null,
    },
    // NatureOfBusinessActivities/NatureOfCoreBusinessActivity are generic GST
    // taxpayer-classification boilerplate ("Supplier of Services") shared by
    // almost every registration, so they carry no real signal for activity
    // parity. The registered goods/services descriptions are the actual
    // specific business activity and are what should be compared against
    // other sources' business-activity text.
    activities: [
      r.NatureOfBusinessActivities,
      r.NatureOfCoreBusinessActivity,
      ...(r.goods_n_service?.services?.map((s) => s.description) || []),
    ].filter(Boolean) as string[],
    statuses: {
      sourceStatus,
      rawSourceStatus: r["GSTIN / UIN Status"] || null,
      filingStatus: Object.values(r.filingData || {}).some((entries) =>
        entries.some((e) => e.Status !== "Filed"),
      )
        ? "PARTIAL"
        : "FILED",
    },
    evidence: { filingData: r.filingData, services: r.goods_n_service?.services },
    rawResponseReference,
  };
}

export function evidenceFromEpfo(
  raw: EpfoDetailedResponse,
  inputIdentifier: string,
  rawResponseReference: string,
): CanonicalEvidence {
  const r = raw.response;
  const sourceStatus = normalizeStatus("EPFO", r.establishmentStatus?.workingStatus);
  return {
    source: "EPFO",
    apiType: "epfo-detailed",
    inputIdentifier,
    returnedIdentifiers: {
      pan: null,
      cin: null,
      gstin: null,
      epfoId: r.establishmentId || null,
      udyamNumber: null,
    },
    names: { legalName: r.establishmentName || null, tradeName: null, otherNames: [] },
    addresses: [
      splitIndianAddress(
        r.establishmentDetails?.splitAddress?.addressLine || r.establishmentDetails?.address,
        r.establishmentDetails?.city || "",
        r.establishmentDetails?.state || "",
        r.establishmentDetails?.pincode || "",
        "establishment",
      ),
    ],
    entityType: normalizeEntityType(r.establishmentDetails?.ownershipType),
    rawEntityType: r.establishmentDetails?.ownershipType || null,
    dates: {
      incorporation: null,
      registration: null,
      setup: parseIndianDate(r.establishmentDetails?.dateOfSetupOfEstablishment),
      coverage: parseIndianDate(r.establishmentStatus?.dateOfCoverage),
      commencement: null,
    },
    activities: r.establishmentDetails?.primaryBusinessActivity
      ? [r.establishmentDetails.primaryBusinessActivity]
      : [],
    statuses: {
      sourceStatus,
      rawSourceStatus: r.establishmentStatus?.workingStatus || null,
      actionableStatus: r.establishmentStatus?.actionableStatus || null,
      panVerification: r.establishmentDetails?.panStatus || null,
    },
    evidence: { paymentEvidence: r.pfPaymentDetails },
    rawResponseReference,
  };
}

export function evidenceFromUdyam(
  raw: UdyamV2Response,
  inputIdentifier: string,
  rawResponseReference: string,
): CanonicalEvidence {
  const r = raw.response;
  const sourceStatus: CanonicalSourceStatus = r.isCancelled ? "INVALID" : "VALID";
  const addr = r.officialAddressOfEnterprise;
  return {
    source: "UDYAM",
    apiType: "udyam-registration-details-with-certificate-v2",
    inputIdentifier,
    names: { legalName: r.nameOfEnterprise || null, tradeName: null, otherNames: [] },
    returnedIdentifiers: {
      pan: null,
      cin: null,
      gstin: null,
      epfoId: null,
      udyamNumber: r.udyamRegistrationNumber || null,
    },
    addresses: addr
      ? [
          {
            type: "official",
            raw: [
              addr.flatDoorBlockNo,
              addr.nameOfPremisesBuilding,
              addr.roadStreetLane,
              addr.villageTown,
              addr.city,
            ]
              .filter(Boolean)
              .join(", "),
            city: addr.city,
            state: addr.state,
            district: addr.district,
            pincode: addr.pincode,
          },
        ]
      : [],
    entityType: normalizeEntityType(r.organisationType),
    rawEntityType: r.organisationType || null,
    dates: {
      incorporation: parseIndianDate(r.dateOfIncorporation),
      registration: parseIndianDate(r.dateOfUdyamRegistration),
      setup: null,
      coverage: null,
      commencement: parseIndianDate(r.dateOfCommencementOfProductionBusiness),
    },
    activities: [
      r.majorActivity,
      ...(r.nationalIndustryClassificationCodes || []).map((n) => n.activity),
    ].filter(Boolean) as string[],
    statuses: {
      sourceStatus,
      rawSourceStatus: r.isCancelled ? "CANCELLED" : "ACTIVE",
    },
    evidence: { msmeClassification: r.enterpriseType, certificateUrl: r.file || null },
    rawResponseReference,
  };
}
