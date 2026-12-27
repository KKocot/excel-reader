import * as XLSX from "xlsx";
import * as cptable from "xlsx/dist/cpexcel.full.mjs";

// The ESM build ships without codepages; legacy .xls files (e.g. cp1250) need them
XLSX.set_cptable(cptable);

/** Reads the first sheet of an Excel file as an array of rows. */
export const read_first_sheet = (buffer: string | ArrayBuffer): unknown[][] => {
  const workbook = XLSX.read(buffer, { type: "array" });
  const worksheet = workbook.Sheets[workbook.SheetNames[0]];
  return XLSX.utils.sheet_to_json<unknown[]>(worksheet, { header: 1 });
};
