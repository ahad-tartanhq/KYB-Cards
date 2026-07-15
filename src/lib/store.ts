import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Connection, Corporate, CorporateInput, VerificationRun } from "./types";

const DEMO_CORPORATES: Corporate[] = [
  {
    id: "demo-mmt",
    companyName: "MakeMyTrip Private Limited",
    corporateReferenceId: "MMT-001",
    contactName: "Rohit Sharma",
    contactEmail: "rohit@makemytrip.com",
    createdAt: new Date(Date.now() - 86400000 * 12).toISOString(),
    vertical: "Private Limited",
    level: "CUSTOM",
    sources: ["PAN", "CIN", "GST", "EPFO", "UDYAM"],
    verificationStatus: "Verified",
    score: 96,
  },
  {
    id: "demo-pentland",
    companyName: "Pentland India Trading Pvt Ltd",
    corporateReferenceId: "PIT-2451",
    contactName: "Ananya Iyer",
    contactEmail: "ananya@pentland.in",
    createdAt: new Date(Date.now() - 86400000 * 7).toISOString(),
    vertical: "Private Limited",
    level: "BASIC",
    sources: ["CIN"],
    verificationStatus: "Not Verified",
  },
  {
    id: "demo-greythr",
    companyName: "Greythr Solutions",
    corporateReferenceId: "GRY-889",
    contactName: "Vikram Rao",
    contactEmail: "vikram@greythr.com",
    createdAt: new Date(Date.now() - 86400000 * 3).toISOString(),
    vertical: "Private Limited",
    level: "EXTRA",
    sources: ["CIN", "EPFO"],
    verificationStatus: "Not Verified",
  },
  {
    id: "demo-happay",
    companyName: "Happay Fintech",
    corporateReferenceId: "HPY-501",
    createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
    vertical: "Partnership",
    verificationStatus: "Verification Not Required",
  },
  {
    id: "demo-niutbxir",
    companyName: "Niutbxir Ventures",
    corporateReferenceId: "NBX-113",
    createdAt: new Date(Date.now() - 86400000).toISOString(),
    vertical: "Proprietorship",
    level: "BASIC",
    sources: ["GST"],
    verificationStatus: "Not Verified",
  },
];

const DEMO_CONNECTIONS: Connection[] = [
  {
    id: "conn-mmt-001",
    corporateId: "demo-mmt",
    corporateName: "MakeMyTrip Private Limited",
    integration: "API",
    syncFrequency: "DAILY",
    status: "Active",
    setupMode: "Self Setup",
    contactName: "Rohit Sharma",
    contactEmail: "rohit@makemytrip.com",
    lastSynced: new Date(Date.now() - 1000 * 60 * 40).toISOString(),
    createdAt: new Date(Date.now() - 86400000 * 10).toISOString(),
  },
  {
    id: "conn-pit-002",
    corporateId: "demo-pentland",
    corporateName: "Pentland India Trading Pvt Ltd",
    integration: "SFTP",
    syncFrequency: "WEEKLY",
    status: "Pending",
    setupMode: "Invite Corporate",
    contactName: "Ananya Iyer",
    contactEmail: "ananya@pentland.in",
    lastSynced: new Date(Date.now() - 86400000 * 2).toISOString(),
    createdAt: new Date(Date.now() - 86400000 * 8).toISOString(),
  },
  {
    id: "conn-gry-003",
    corporateId: "demo-greythr",
    corporateName: "Greythr Solutions",
    integration: "HRMS",
    syncFrequency: "DAILY",
    status: "Active",
    setupMode: "Invite Corporate",
    contactName: "Vikram Rao",
    contactEmail: "vikram@greythr.com",
    lastSynced: new Date(Date.now() - 1000 * 60 * 95).toISOString(),
    createdAt: new Date(Date.now() - 86400000 * 5).toISOString(),
  },
  {
    id: "conn-hpy-004",
    corporateId: "demo-happay",
    corporateName: "Happay Fintech",
    integration: "UPLOAD CSV",
    syncFrequency: "MONTHLY",
    status: "Terminated",
    lastSynced: new Date(Date.now() - 86400000 * 20).toISOString(),
    setupMode: "Self Setup",
    createdAt: new Date(Date.now() - 86400000 * 25).toISOString(),
  },
  {
    id: "conn-nbx-005",
    corporateId: "demo-niutbxir",
    corporateName: "Niutbxir Ventures",
    integration: "API",
    syncFrequency: "WEEKLY",
    status: "Pending",
    setupMode: "Invite Corporate",
    lastSynced: new Date(Date.now() - 86400000 * 3).toISOString(),
    createdAt: new Date(Date.now() - 86400000 * 4).toISOString(),
  },
];

interface AppState {
  corporates: Corporate[];
  connections: Connection[];
  runs: VerificationRun[];
  draft: CorporateInput | null;
  currentRun: VerificationRun | null;
  /** Global Settings → "Verify upcoming corporates" toggle. Defaults to enabled. */
  verificationEnabled: boolean;

  setVerificationEnabled: (enabled: boolean) => void;
  setDraft: (d: CorporateInput | null) => void;
  setCurrentRun: (r: VerificationRun | null) => void;
  addCorporate: (c: Corporate) => void;
  updateCorporate: (id: string, patch: Partial<Corporate>) => void;
  addConnection: (c: Connection) => void;
  addRun: (r: VerificationRun) => void;
  resetPrototypeData: () => void;
}

export const useApp = create<AppState>()(
  persist(
    (set) => ({
      corporates: DEMO_CORPORATES,
      connections: DEMO_CONNECTIONS,
      runs: [],
      draft: null,
      currentRun: null,
      verificationEnabled: true,

      setVerificationEnabled: (enabled) => set({ verificationEnabled: enabled }),
      setDraft: (draft) => set({ draft }),
      setCurrentRun: (currentRun) => set({ currentRun }),
      addCorporate: (c) => set((s) => ({ corporates: [c, ...s.corporates] })),
      updateCorporate: (id, patch) =>
        set((s) => ({
          corporates: s.corporates.map((c) => (c.id === id ? { ...c, ...patch } : c)),
        })),
      addConnection: (c) => set((s) => ({ connections: [c, ...s.connections] })),
      addRun: (r) => set((s) => ({ runs: [r, ...s.runs] })),
      resetPrototypeData: () =>
        set({
          corporates: DEMO_CORPORATES,
          connections: DEMO_CONNECTIONS,
          runs: [],
          draft: null,
          currentRun: null,
          verificationEnabled: true,
        }),
    }),
    { name: "hypersync-verification-v7" },
  ),
);
