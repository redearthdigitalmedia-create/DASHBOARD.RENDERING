import XLSX from "xlsx";
import { db } from "../server/db";
import { projects } from "../shared/schema";

const FILE = "attached_assets/RENDERING.DASBOARD_1784902689088.xlsx";

function excelDateToISO(serial: number | undefined | null): string | null {
  if (serial === undefined || serial === null || serial === "") return null;
  if (typeof serial !== "number") return null;
  const ms = Math.round((serial - 25569) * 86400 * 1000);
  const d = new Date(ms);
  return d.toISOString().slice(0, 10);
}

function normalizeEnum(value: string | undefined | null): string | null {
  if (!value) return null;
  return String(value).trim().replace(/\s+/g, "_").toUpperCase();
}

const VALID_STATUSES = new Set([
  "QUOTE",
  "SERVICE_AGREEMENT",
  "MODELING_WORKING",
  "LUMION",
  "INVOICE_SENT",
  "COMPLETE",
  "COMPLETE_PAID",
  "REVISIONS",
]);

const VALID_JOB_TYPES = new Set([
  "RENDERINGS",
  "FLOORPLANS",
  "SITE_PLANS",
  "VIRTUAL_STAGING",
  "MULTIPLE_ASSETS",
]);

const VALID_MANAGERS = new Set(["MEGAN", "JOHN", "GREG"]);

async function main() {
  const existing = await db.select({ id: projects.id }).from(projects).limit(1);
  if (existing.length > 0) {
    console.error(
      "ABORT: projects table already has data. This one-time import script is not idempotent — running it again would create duplicates. Delete existing rows first if you really want to re-import."
    );
    process.exit(1);
  }

  const wb = XLSX.readFile(FILE);
  const rows: any[] = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]]);
  console.log(`Read ${rows.length} rows from backup`);

  let imported = 0;
  const errors: string[] = [];

  for (const row of rows) {
    try {
      const jobType = normalizeEnum(row["Job Type"]);
      const status = normalizeEnum(row["Project Status"]);
      const manager = normalizeEnum(row["Project Manager"]);

      if (!jobType || !VALID_JOB_TYPES.has(jobType)) {
        errors.push(`${row["Order Number"]}: invalid job type "${row["Job Type"]}"`);
        continue;
      }
      if (!status || !VALID_STATUSES.has(status)) {
        errors.push(`${row["Order Number"]}: invalid status "${row["Project Status"]}"`);
        continue;
      }
      if (!manager || !VALID_MANAGERS.has(manager)) {
        errors.push(`${row["Order Number"]}: invalid manager "${row["Project Manager"]}"`);
        continue;
      }

      await db.insert(projects).values({
        orderNumber: String(row["Order Number"] || "").trim(),
        entryDate: excelDateToISO(row["Entry Date"]) || new Date().toISOString().slice(0, 10),
        clientName: String(row["Client Name"] || "Unknown Client").trim(),
        contactName: String(row["Contact Name"] || "Unknown Contact").trim(),
        clientEmail: null,
        projectManager: manager as any,
        projectName: String(row["Project Name"] || "Untitled Project").trim(),
        jobType: jobType as any,
        jobTypeOption: row["Job Type Option"] ? String(row["Job Type Option"]).trim() : null,
        jobTypeOptionDetail: row["Job Type Option Detail"] ? String(row["Job Type Option Detail"]).trim() : null,
        projectQuote: row["Project Quote"] != null ? String(row["Project Quote"]) : null,
        projectStatus: status as any,
        projectStartDate: excelDateToISO(row["Start Date"]),
        vendor: row["Vendor"] ? String(row["Vendor"]).trim() : null,
        productionCost: row["Production Cost"] != null ? String(row["Production Cost"]) : null,
        actualDelivery: excelDateToISO(row["Delivery Date"]),
      });
      imported++;
    } catch (e: any) {
      errors.push(`${row["Order Number"]}: ${e.message}`);
    }
  }

  console.log(`Imported: ${imported}/${rows.length}`);
  if (errors.length) {
    console.log("Errors:");
    errors.forEach((e) => console.log("  -", e));
  }
  process.exit(0);
}

main().catch((e) => {
  console.error("Import failed:", e);
  process.exit(1);
});
