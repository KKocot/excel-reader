import { describe, it, expect } from "vitest";
import * as XLSX from "xlsx-js-style";
import { read_first_sheet } from "./read-first-sheet";

const DATE_SERIAL = 45000;

const build_file = (bookType: XLSX.BookType): ArrayBuffer => {
  const workbook = XLSX.utils.book_new();
  const worksheet = XLSX.utils.aoa_to_sheet([
    ["Textbox5", "Tydzień", "Data", "Aktywny"],
    ["Szkoła Łódź", 12, { t: "n", v: DATE_SERIAL, z: "yyyy-mm-dd" }, true],
    [],
    ["Żółć", null, 1.5, false],
  ]);
  XLSX.utils.book_append_sheet(workbook, worksheet, "Pierwszy");
  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.aoa_to_sheet([["inny arkusz"]]),
    "Drugi"
  );
  return XLSX.write(workbook, { type: "array", bookType });
};

describe("read_first_sheet", () => {
  it.each<XLSX.BookType>(["xlsx", "biff8", "ods"])(
    "should return raw rows of the first sheet from a %s file",
    (book_type) => {
      expect(read_first_sheet(build_file(book_type))).toEqual([
        ["Textbox5", "Tydzień", "Data", "Aktywny"],
        ["Szkoła Łódź", 12, DATE_SERIAL, true],
        [],
        ["Żółć", undefined, 1.5, false],
      ]);
    }
  );

  it("should decode Polish characters from a legacy cp1250 xls file", () => {
    // BIFF2 records: BOF, CODEPAGE 1250, LABEL A1 with "Łódź", EOF
    const bytes = new Uint8Array([
      0x09, 0x00, 0x04, 0x00, 0x02, 0x00, 0x10, 0x00,
      0x42, 0x00, 0x02, 0x00, 0xe2, 0x04,
      0x04, 0x00, 0x0c, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x04,
      0xa3, 0xf3, 0x64, 0x9f,
      0x0a, 0x00, 0x00, 0x00,
    ]);

    expect(read_first_sheet(bytes.buffer)).toEqual([["Łódź"]]);
  });
});
