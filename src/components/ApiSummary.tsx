import type { ApiResult } from "@/lib/types";

export function ApiSummary({ apis }: { apis: ApiResult[] }) {
  const rows: { label: string; value: string }[] = [];
  const seen = new Set<string>();
  const add = (label: string, value: unknown) => {
    if (value === undefined || value === null) return;
    const v = Array.isArray(value) ? value.join(", ") : String(value);
    if (!v || seen.has(label)) return;
    seen.add(label);
    rows.push({ label, value: v });
  };
  for (const api of apis) {
    if (!api.data) continue;
    const d = api.data;
    add(
      "Company Name",
      d["Company Name"] ||
        d["Entity Name"] ||
        d["Legal Name"] ||
        d["Establishment Name"] ||
        d["Name of Enterprise"] ||
        d["Trade Name"],
    );
    add("CIN", d["CIN"] || d["CIN List"]);
    add("PAN", d["PAN"]);
    add("GSTIN", d["GSTIN"] || d["GSTIN List"]);
    add(
      "Address",
      d["Registered Address"] ||
        d["Principal Place of Business"] ||
        d["Address"] ||
        d["Official Address"],
    );
    add(
      "Company Status",
      d["Company Status"] || d["GST Status"] || d["Establishment Status"] || d["Working Status"],
    );
    add("Company Type", d["Company Type"] || d["Taxpayer Type"]);
    add(
      "Date of Incorporation",
      d["Date of Incorporation"] || d["Registration Date"] || d["Date of Registration"],
    );
    add("Filing Status", d["Filing Status"] || d["Return Filing Status"]);
    add("Enterprise Type", d["Enterprise Type"]);
    add("UDYAM", d["UDYAM Number"] || d["UDYAM"]);
  }
  if (rows.length === 0) {
    return <div className="text-xs text-muted-foreground">No details retrieved.</div>;
  }
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-2 text-sm">
      {rows.map((r) => (
        <div
          key={r.label}
          className="flex justify-between gap-3 py-1 border-b border-border/50 last:border-0"
        >
          <span className="text-muted-foreground">{r.label}</span>
          <span className="font-medium text-right">{r.value}</span>
        </div>
      ))}
    </div>
  );
}
