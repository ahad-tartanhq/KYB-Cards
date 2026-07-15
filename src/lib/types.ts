// ---------------------------------------------------------------------------
// HyperVerify data model
// ---------------------------------------------------------------------------
// This file is the single source of truth for the HyperVerify type system.
// It supersedes the earlier single-flow MVP model (kept in spirit, not in
// shape) with the full Basic / Extra / Build Custom model described in the
// HyperVerify functional specification.

export type VerificationSource = "PAN" | "CIN" | "GST" | "EPFO" | "UDYAM";
export const ALL_SOURCES: VerificationSource[] = ["PAN", "CIN", "GST", "EPFO", "UDYAM"];

// Retained alias so existing imports (`VerificationField`) keep compiling.
export type VerificationField = VerificationSource;
export const ALL_FIELDS = ALL_SOURCES;

export const VERTICALS = [
  "Proprietorship",
  "Partnership",
  "Private Limited",
  "Public Limited",
  "LLP",
] as const;
// Internal type retained as `Vertical`; user-facing label is "Company Vertical".
export type Vertical = (typeof VERTICALS)[number];

export type VerificationLevel = "BASIC" | "EXTRA" | "CUSTOM";

// ---------------------------------------------------------------------------
// API catalogue (section 13)
// ---------------------------------------------------------------------------

export type ApiType =
  | "cin-advanced"
  | "pan-to-cin"
  | "gst-advanced-2"
  | "pan-gst-advanced-l2"
  | "epfo-detailed"
  | "udyam-registration-details-with-certificate-v2";

export const API_NAMES: Record<ApiType, string> = {
  "cin-advanced": "CIN Detailed",
  "pan-to-cin": "PAN to CIN",
  "gst-advanced-2": "GST Advanced",
  "pan-gst-advanced-l2": "PAN to GST",
  "epfo-detailed": "EPFO Detailed",
  "udyam-registration-details-with-certificate-v2": "UDYAM Verification with Certificate",
};

/** Which APIs a source can trigger, keyed by whether they are the "primary" API for direct user input. */
export const SOURCE_APIS: Record<VerificationSource, ApiType[]> = {
  PAN: ["pan-to-cin", "pan-gst-advanced-l2"],
  CIN: ["cin-advanced"],
  GST: ["gst-advanced-2"],
  EPFO: ["epfo-detailed"],
  UDYAM: ["udyam-registration-details-with-certificate-v2"],
};

// ---------------------------------------------------------------------------
// Source capability matrix (section 7 / 10.5)
// ---------------------------------------------------------------------------

export type Capability =
  | "name"
  | "address"
  | "entity_type"
  | "incorporation_date"
  | "registration_date"
  | "business_activity"
  | "status"
  | "filing_status"
  | "certificate"
  | "pan_value"
  | "linked_cin"
  | "linked_gstin";

/**
 * Capabilities of the *canonical business-profile* evidence each source produces.
 * PAN itself has no standalone profile capability — it is a discovery source only
 * (see SOURCE_APIS / the execution planner), so it is intentionally absent here.
 */
export const SOURCE_CAPABILITIES: Record<Exclude<VerificationSource, "PAN">, Capability[]> = {
  CIN: [
    "name",
    "address",
    "entity_type",
    "incorporation_date",
    "business_activity",
    "status",
    "filing_status",
    "pan_value",
  ],
  GST: [
    "name",
    "address",
    "entity_type",
    "registration_date",
    "business_activity",
    "status",
    "filing_status",
  ],
  EPFO: ["name", "address", "entity_type", "registration_date", "business_activity", "status"],
  UDYAM: [
    "name",
    "address",
    "entity_type",
    "incorporation_date",
    "registration_date",
    "business_activity",
    "status",
    "certificate",
  ],
};

// ---------------------------------------------------------------------------
// Check definitions — generated fresh for every verification run by the
// execution planner (src/lib/execution-planner.ts). There is no persisted,
// named "Verification Flow" entity anymore: level + sources fully determine
// the checks, weights and (internal, never-shown) threshold for a run.
// ---------------------------------------------------------------------------

export type CheckType =
  | "NAME_PARITY"
  | "IDENTIFIER_MATCH"
  | "LINKAGE"
  | "STATUS_VALID"
  | "ADDRESS_PARITY"
  | "ENTITY_TYPE_PARITY"
  | "ACTIVITY_PARITY"
  | "DATE_PARITY"
  | "FILING_STATUS"
  | "CERTIFICATE_AVAILABLE"
  | "SOURCE_AVAILABLE";

export type FailureAction =
  "NOT_VERIFIED" | "REDUCE_SCORE" | "WARNING" | "MANUAL_REVIEW" | "IGNORE";

export interface CheckDefinition {
  id: string;
  type: CheckType;
  label: string;
  /** Sources this check compares/relies on. Length 1 for user-vs-source, 2 for source-vs-source. */
  sources: VerificationSource[];
  mandatory: boolean;
  /** Weight as a percentage point contribution before dynamic re-normalization. */
  weight: number;
  enabled: boolean;
  failureAction: FailureAction;
  /** What happens when the underlying data is unavailable rather than mismatched. */
  unavailableAction: "UNAVAILABLE" | "SKIP_AND_REWEIGHT";
}

export type VerdictModel = "THRESHOLD_ONLY" | "MANDATORY_PLUS_THRESHOLD" | "RAG" | "SOURCE_MINIMUM";

export interface SourceBehaviorConfig {
  /** PAN only: which discovery APIs to run. */
  runPanToCin?: boolean;
  runPanToGst?: boolean;
  /** EPFO only. */
  employeeListMonths?: number;
  usePanStatusRule?: boolean;
  /** UDYAM only. */
  requireCertificate?: boolean;
}

// ---------------------------------------------------------------------------
// Prototype test-scenario control (non-production)
// ---------------------------------------------------------------------------

export type PrototypeScenario =
  | "pass"
  | "partial_match"
  | "fail"
  | "api_timeout"
  | "api_4xx"
  | "api_5xx"
  | "no_record_found"
  | "multiple_cins"
  | "multiple_gstins"
  | "cancelled_gst"
  | "inactive_cin"
  | "epfo_not_live"
  | "cancelled_udyam"
  | "address_mismatch"
  | "name_mismatch"
  | "missing_optional_data";

export const PROTOTYPE_SCENARIOS: { value: PrototypeScenario; label: string }[] = [
  { value: "pass", label: "Pass — all sources match" },
  { value: "partial_match", label: "Partial Match" },
  { value: "fail", label: "Fail — mismatch across the board" },
  { value: "api_timeout", label: "API Timeout" },
  { value: "api_4xx", label: "API 4xx (invalid / not found)" },
  { value: "api_5xx", label: "API 5xx (upstream failure)" },
  { value: "no_record_found", label: "No Record Found" },
  { value: "multiple_cins", label: "Multiple CINs from PAN" },
  { value: "multiple_gstins", label: "Multiple GSTINs from PAN" },
  { value: "cancelled_gst", label: "Cancelled GST" },
  { value: "inactive_cin", label: "Inactive CIN" },
  { value: "epfo_not_live", label: "EPFO Not Live" },
  { value: "cancelled_udyam", label: "Cancelled UDYAM" },
  { value: "address_mismatch", label: "Address Mismatch" },
  { value: "name_mismatch", label: "Name Mismatch" },
  { value: "missing_optional_data", label: "Missing Optional Data" },
];

// Backwards-compat alias for the old single-scenario type used in a couple of
// legacy call sites during the migration.
export type MockScenario = PrototypeScenario;

// ---------------------------------------------------------------------------
// Corporate input / creation
// ---------------------------------------------------------------------------

export interface CorporateInput {
  companyName: string;
  referenceId?: string;
  corporateReferenceId: string;
  contactName?: string;
  contactEmail?: string;
  contactPhone?: string;
  address?: string;
  verify: boolean;
  vertical?: Vertical;
  level?: VerificationLevel;
  sources?: VerificationSource[];
  pan?: string;
  cin?: string;
  gst?: string;
  epfo?: string;
  udyam?: string;
  scenario?: PrototypeScenario;
}

// ---------------------------------------------------------------------------
// Canonical evidence model (section 14)
// ---------------------------------------------------------------------------

export interface CanonicalAddress {
  type: "registered" | "principal" | "establishment" | "official" | "plant" | "other";
  raw: string;
  city?: string;
  state?: string;
  district?: string;
  pincode?: string;
}

export type CanonicalEntityType =
  "PRIVATE_LIMITED" | "PUBLIC_LIMITED" | "PROPRIETORSHIP" | "PARTNERSHIP" | "LLP" | "UNKNOWN";

export type CanonicalSourceStatus = "VALID" | "INVALID" | "REVIEW" | "UNKNOWN";

export interface CanonicalEvidence {
  source: VerificationSource;
  apiType: ApiType;
  inputIdentifier: string;
  returnedIdentifiers: {
    pan: string | null;
    cin: string | null;
    gstin: string | null;
    epfoId: string | null;
    udyamNumber: string | null;
  };
  names: {
    legalName: string | null;
    tradeName: string | null;
    otherNames: string[];
  };
  addresses: CanonicalAddress[];
  entityType: CanonicalEntityType | null;
  rawEntityType: string | null;
  dates: {
    incorporation: string | null; // ISO yyyy-mm-dd
    registration: string | null;
    setup: string | null;
    coverage: string | null;
    commencement: string | null;
  };
  activities: string[];
  statuses: {
    sourceStatus: CanonicalSourceStatus;
    rawSourceStatus: string | null;
    filingStatus?: string | null;
    complianceStatus?: string | null;
    actionableStatus?: string | null;
    panVerification?: string | null;
  };
  evidence: {
    filingData?: unknown;
    certificateUrl?: string | null;
    directors?: unknown;
    msmeClassification?: unknown;
    services?: unknown;
    paymentEvidence?: unknown;
  };
  rawResponseReference: string; // key into the run's raw-response store
}

/** A single candidate returned by a discovery API (pan-to-cin / pan-to-gst) before selection. */
export interface LinkedCandidate {
  identifier: string; // CIN or GSTIN
  entityName: string;
  status?: string | null;
}

// ---------------------------------------------------------------------------
// Verification run / execution
// ---------------------------------------------------------------------------

export type SourceExecutionStatus =
  "queued" | "running" | "passed" | "failed" | "retrying" | "no_record_found";

export type SourceFailureType = "TIMEOUT" | "HTTP_4XX" | "HTTP_5XX" | "NOT_FOUND";

export interface SourceExecution {
  id: string;
  source: VerificationSource;
  apiType: ApiType;
  trigger: "USER_INPUT" | "DERIVED";
  dependsOn?: string; // id of the SourceExecution this one is chained from
  inputIdentifier?: string;
  status: SourceExecutionStatus;
  evidence?: CanonicalEvidence;
  linkedCandidates?: LinkedCandidate[];
  selectedCandidate?: string;
  error?: { type: SourceFailureType; message: string };
  startedAt?: string;
  completedAt?: string;
}

export type CheckStatus = "PASS" | "FAIL" | "UNAVAILABLE";

export interface CheckResult {
  id: string;
  type: CheckType;
  sources: VerificationSource[];
  mandatory: boolean;
  weight: number; // re-normalized weight actually applied (0-100)
  status: CheckStatus;
  displayMessage: string;
  internalDetails?: Record<string, unknown>;
}

export type RunExecutionStatus = "COMPLETED" | "PARTIALLY_COMPLETED" | "PENDING" | "FAILED";
export type Verdict = "VERIFIED" | "NOT_VERIFIED" | "PENDING_REVIEW";

export interface VerificationRun {
  id: string;
  corporateId?: string;
  level: VerificationLevel;
  sources: VerificationSource[];
  inputs: {
    companyName: string;
    pan?: string;
    cin?: string;
    gstin?: string;
    epfoId?: string;
    udyamNumber?: string;
  };
  sourceExecutions: SourceExecution[];
  checkResults: CheckResult[];
  internalScore: number;
  internalThreshold: number;
  verdict: Verdict;
  executionStatus: RunExecutionStatus;
  scenario?: PrototypeScenario;
  createdAt: string;
}

// ---------------------------------------------------------------------------
// Legacy result shapes — retained so ApiSummary.tsx and any leftover call
// sites keep compiling while everything is migrated to VerificationRun.
// ---------------------------------------------------------------------------

export interface ApiResult {
  api: string;
  status: "success" | "failed";
  data?: Record<string, unknown>;
  error?: string;
}

export interface CheckItem {
  label: string;
  passed: boolean;
  detail?: string;
}

export interface ScoreBreakdown {
  companyNameMatch: number;
  identifierLinkage: number;
  addressMatch: number;
  businessTypeMatch: number;
  activeStatus: number;
  total: number;
}

export interface VerificationResult {
  apis: ApiResult[];
  checks: CheckItem[];
  score: ScoreBreakdown;
  threshold: number;
  verified: boolean;
}

// ---------------------------------------------------------------------------
// Corporate
// ---------------------------------------------------------------------------

export type VerificationStatus =
  "Verified" | "Not Verified" | "Verification Not Required" | "Pending Review";

export interface Corporate {
  id: string;
  companyName: string;
  referenceId?: string;
  corporateReferenceId: string;
  contactName?: string;
  contactEmail?: string;
  contactPhone?: string;
  address?: string;
  createdAt: string;
  vertical?: Vertical;
  level?: VerificationLevel;
  sources?: VerificationSource[];
  verificationStatus: VerificationStatus;
  latestVerificationRunId?: string;
  // legacy convenience fields (still populated for the result/summary screens)
  score?: number;
  input?: CorporateInput;
  result?: VerificationResult;
}

// ---------------------------------------------------------------------------
// Connections (unchanged from v1)
// ---------------------------------------------------------------------------

export const INTEGRATIONS = ["HRMS", "UPLOAD CSV", "SFTP", "API"] as const;
export type IntegrationType = (typeof INTEGRATIONS)[number];

export const SYNC_FREQUENCIES = ["DAILY", "WEEKLY", "MONTHLY"] as const;
export type SyncFrequency = (typeof SYNC_FREQUENCIES)[number];

export type ConnectionStatus = "Active" | "Pending" | "Terminated";

export interface Connection {
  id: string;
  corporateId: string;
  corporateName: string;
  integration?: IntegrationType;
  syncFrequency?: SyncFrequency;
  status: ConnectionStatus;
  setupMode: "Invite Corporate" | "Self Setup";
  contactName?: string;
  contactEmail?: string;
  contactPhone?: string;
  lastSynced: string;
  createdAt: string;
}
