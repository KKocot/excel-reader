import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { raportGenarator } from "./raport-genarator";
import { ClassesGroupProps, ClassStatus } from "@/types";

/**
 * Unit tests for raport-genarator module
 * Tests core business logic for CSV transformation and color status mapping
 */

const WEEK_40_DATE = "2026-10-01";
const WEEK_41_DATE = "2026-10-08";

describe("raport_genarator", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 27, 12));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe("raportGenarator", () => {
    it("should return null when input is null", () => {
      const result = raportGenarator(null);
      expect(result).toBeNull();
    });

    it("should return empty array when input is empty array", () => {
      const result = raportGenarator([]);
      expect(result).toEqual([]);
    });

    it("should extract school title from first element", () => {
      const mockData: ClassesGroupProps[][] = [
        [
          {
            Textbox5: "Szkoła Test / Szkoła Podstawowa\rDodatkowe info",
            __parsed_extra: [],
          },
          {
            Textbox5: "Headers",
            __parsed_extra: ["Data", "Para", "Status"],
          },
        ],
      ];

      const result = raportGenarator(mockData);
      expect(result).toBeDefined();
      expect(result).toHaveLength(1);
      expect(result?.[0]?.title).toBe("Szkoła Test");
    });

    it("should process CSV data with student pairs and class statuses", () => {
      const mockData: ClassesGroupProps[][] = [
        [
          {
            Textbox5: "Test School / Szkoła Podstawowa",
            __parsed_extra: [],
          },
          {
            Textbox5: "Headers",
            __parsed_extra: ["Data", "Para", "Status"],
          },
          {
            Textbox5: "Tydzień 40",
            __parsed_extra: [
              WEEK_40_DATE,
              "Jan Kowalski Nowak 2026-10-01",
              "spotkanie_zaakceptowane",
            ],
          },
          {
            Textbox5: "Tydzień 41",
            __parsed_extra: [
              WEEK_41_DATE,
              "Jan Kowalski Nowak 2026-10-01",
              "odwolal_wolontariusz",
            ],
          },
        ],
      ];

      const result = raportGenarator(mockData);
      expect(result).toBeDefined();
      expect(result?.[0]?.list).toBeDefined();
      expect(result?.[0]?.list?.length).toBeGreaterThan(0);
    });

    it("should skip first two elements (school name and headers)", () => {
      const mockData: ClassesGroupProps[][] = [
        [
          {
            Textbox5: "School Name / Szkoła Podstawowa",
            __parsed_extra: [],
          },
          {
            Textbox5: "Headers row",
            __parsed_extra: ["Col1", "Col2", "Col3"],
          },
        ],
      ];

      const result = raportGenarator(mockData);
      expect(result?.[0]?.list).toEqual([]);
    });

    it("should handle multiple schools in input", () => {
      const mockData: ClassesGroupProps[][] = [
        [
          {
            Textbox5: "School 1 / Szkoła Podstawowa",
            __parsed_extra: [],
          },
          { Textbox5: "Headers", __parsed_extra: [] },
        ],
        [
          {
            Textbox5: "School 2 / Szkoła Podstawowa",
            __parsed_extra: [],
          },
          { Textbox5: "Headers", __parsed_extra: [] },
        ],
      ];

      const result = raportGenarator(mockData);
      expect(result).toHaveLength(2);
      expect(result?.[0]?.title).toBe("School 1");
      expect(result?.[1]?.title).toBe("School 2");
    });

    it("should deduplicate schools when same school appears in multiple files", () => {
      const mockData: ClassesGroupProps[][] = [
        [
          {
            Textbox5: "Test School / Szkoła Podstawowa",
            __parsed_extra: [],
          },
          {
            Textbox5: "Headers",
            __parsed_extra: ["Data", "Para", "Status"],
          },
          {
            Textbox5: "Tydzień 40",
            __parsed_extra: [
              WEEK_40_DATE,
              "Jan Kowalski Nowak 2026-10-01",
              "spotkanie_zaakceptowane",
            ],
          },
        ],
        [
          {
            Textbox5: "Test School / Szkoła Podstawowa",
            __parsed_extra: [],
          },
          {
            Textbox5: "Headers",
            __parsed_extra: ["Data", "Para", "Status"],
          },
          {
            Textbox5: "Tydzień 41",
            __parsed_extra: [
              WEEK_41_DATE,
              "Anna Nowak Lis 2026-10-01",
              "odwolal_wolontariusz",
            ],
          },
        ],
      ];

      const result = raportGenarator(mockData);
      // Should have only 1 school, not 2
      expect(result).toHaveLength(1);
      expect(result?.[0]?.title).toBe("Test School");
      // Should have 2 pairs
      expect(result?.[0]?.list.length).toBe(2);
    });

    it("should merge pairs when same pair exists in multiple files for same school", () => {
      const mockData: ClassesGroupProps[][] = [
        [
          {
            Textbox5: "Test School / Szkoła Podstawowa",
            __parsed_extra: [],
          },
          {
            Textbox5: "Headers",
            __parsed_extra: ["Data", "Para", "Status"],
          },
          {
            Textbox5: "Tydzień 2",
            __parsed_extra: [
              "2026-01-05",
              "Jan Kowalski Nowak 2026-01-01",
              "spotkanie_zaakceptowane",
            ],
          },
        ],
        [
          {
            Textbox5: "Test School / Szkoła Podstawowa",
            __parsed_extra: [],
          },
          {
            Textbox5: "Headers",
            __parsed_extra: ["Data", "Para", "Status"],
          },
          {
            Textbox5: "Tydzień 3",
            __parsed_extra: [
              "2026-01-12",
              "Jan Kowalski Nowak 2026-01-01",
              "odwolal_wolontariusz",
            ],
          },
        ],
      ];

      const result = raportGenarator(mockData);
      expect(result).toHaveLength(1);
      expect(result?.[0]?.list.length).toBe(1); // Only 1 pair, not 2
      // Check that pair was merged correctly
      const pair = result?.[0]?.list[0];
      expect(pair?.pair).toBe("Jan Kowalski Nowak");
      expect(pair?.fullWeeks.length).toBeGreaterThan(1);
    });

    const get_school_file = (
      ...rows: [date: string, status: ClassStatus][]
    ): ClassesGroupProps[] => [
      { Textbox5: "Test School", __parsed_extra: [] },
      { Textbox5: "Headers", __parsed_extra: [] },
      ...rows.map(([date, status]) => ({
        Textbox5: "Tydzień",
        __parsed_extra: [date, "Jan Kowalski Nowak 2026-09-01", status],
      })),
    ];

    const get_checked_weeks = (files: ClassesGroupProps[][]) =>
      raportGenarator(files)?.[0]?.list[0]?.fullWeeks.filter((w) => w.check);

    it("should keep statuses of the same pair from both files", () => {
      expect(
        get_checked_weeks([
          get_school_file([WEEK_40_DATE, "spotkanie_zaakceptowane"]),
          get_school_file([WEEK_41_DATE, "odwolal_wolontariusz"]),
        ])
      ).toEqual([
        {
          week: 40,
          check: true,
          status: "spotkanie_zaakceptowane",
          status_color: "green",
        },
        {
          week: 41,
          check: true,
          status: "odwolal_wolontariusz",
          status_color: "yellow",
        },
      ]);
    });

    it("should keep the status from the first file when both files have the same week", () => {
      const checked_weeks = get_checked_weeks([
        get_school_file([WEEK_40_DATE, "spotkanie_zaakceptowane"]),
        get_school_file([WEEK_40_DATE, "odwolal_wolontariusz"]),
      ]);
      expect(checked_weeks?.map((w) => w.status)).toEqual([
        "spotkanie_zaakceptowane",
      ]);
    });
  });

  describe("Color status mapping", () => {
    const test_color_status = (status: ClassStatus, expectedColor: string) => {
      const mockData: ClassesGroupProps[][] = [
        [
          {
            Textbox5: "Test School / Szkoła Podstawowa",
            __parsed_extra: [],
          },
          {
            Textbox5: "Headers",
            __parsed_extra: ["Data", "Para", "Status"],
          },
          {
            Textbox5: "Tydzień 40",
            __parsed_extra: [WEEK_40_DATE, "Test Student Nowak 2026-09-01", status],
          },
        ],
      ];

      const result = raportGenarator(mockData);
      const weekItem = result?.[0]?.list[0]?.fullWeeks.find(
        (w) => w.status === status
      );
      expect(weekItem?.status_color).toBe(expectedColor);
    };

    it("should map spotkanie_do_akceptacji to green", () => {
      test_color_status("spotkanie_do_akceptacji", "green");
    });

    it("should map spotkanie_zaakceptowane to green", () => {
      test_color_status("spotkanie_zaakceptowane", "green");
    });

    it("should map wydarzenie_do_akceptacji to green", () => {
      test_color_status("wydarzenie_do_akceptacji", "green");
    });

    it("should map wydarzenie_zaakceptowane to green", () => {
      test_color_status("wydarzenie_zaakceptowane", "green");
    });

    it("should map odrabianie_zajec_zaakceptowane to green", () => {
      test_color_status("odrabianie_zajec_zaakceptowane", "green");
    });

    it("should map odrabianie_zajec_do_akceptacji to green", () => {
      test_color_status("odrabianie_zajec_do_akceptacji", "green");
    });

    it("should map odwolal_wolontariusz to yellow", () => {
      test_color_status("odwolal_wolontariusz", "yellow");
    });

    it("should map odwolalo_dziecko to yellow", () => {
      test_color_status("odwolalo_dziecko", "yellow");
    });

    it("should map brak_zajec to red", () => {
      test_color_status("brak_zajec", "red");
    });
  });

  describe("Week array generation", () => {
    it("should generate week arrays for pairs", () => {
      const mockData: ClassesGroupProps[][] = [
        [
          {
            Textbox5: "Test School / Szkoła Podstawowa",
            __parsed_extra: [],
          },
          {
            Textbox5: "Headers",
            __parsed_extra: ["Data", "Para", "Status"],
          },
          {
            Textbox5: "Tydzień 40",
            __parsed_extra: [
              WEEK_40_DATE,
              "Test Student Nowak 2026-09-01",
              "spotkanie_zaakceptowane",
            ],
          },
        ],
      ];

      const result = raportGenarator(mockData);
      expect(result).toBeDefined();
      if (result && result[0].list.length > 0) {
        const item = result[0].list[0];
        expect(item.fullWeeks).toBeDefined();
        expect(Array.isArray(item.fullWeeks)).toBe(true);
        expect(item.fullWeeks.length).toBeGreaterThan(0);
      }
    });

    it("should mark weeks with classes as checked", () => {
      const mockData: ClassesGroupProps[][] = [
        [
          {
            Textbox5: "Test School / Szkoła Podstawowa",
            __parsed_extra: [],
          },
          {
            Textbox5: "Headers",
            __parsed_extra: ["Data", "Para", "Status"],
          },
          {
            Textbox5: "Tydzień 40",
            __parsed_extra: [
              WEEK_40_DATE,
              "Test Student Nowak 2026-09-01",
              "spotkanie_zaakceptowane",
            ],
          },
        ],
      ];

      const result = raportGenarator(mockData);
      expect(result).toBeDefined();
      expect(result).not.toBeNull();
      expect(result?.length).toBeGreaterThan(0);

      if (result && result[0].list.length > 0) {
        const item = result[0].list[0];
        expect(item.fullWeeks).toBeDefined();
        expect(Array.isArray(item.fullWeeks)).toBe(true);

        const checkedWeeks = item.fullWeeks.filter((w) => w.check);
        // Week 40 should be marked as checked
        expect(checkedWeeks.map((w) => w.week)).toEqual([40]);
      }
    });

    const get_weeks = (today: Date, pair: string) => {
      vi.setSystemTime(today);
      const result = raportGenarator([
        [
          { Textbox5: "Test School", __parsed_extra: [] },
          { Textbox5: "Headers", __parsed_extra: [] },
          {
            Textbox5: "Tydzień",
            __parsed_extra: ["2026-12-22", pair, "spotkanie_zaakceptowane"],
          },
        ],
      ]);
      return result?.[0]?.list[0]?.fullWeeks.map((w) => w.week);
    };

    it("should list weeks up to the previous one at the end of the year", () => {
      expect(
        get_weeks(new Date(2026, 11, 27, 12), "Jan Kowalski Nowak 2026-10-01")
      ).toEqual([42, 43, 44, 45, 46, 47, 48, 49, 50, 51]);
    });

    it("should include week 52 when the current week is 53", () => {
      expect(
        get_weeks(new Date(2026, 11, 30, 12), "Jan Kowalski Nowak 2026-10-01")
      ).toEqual([42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52]);
    });

    it("should treat first days of January as week 53 of the previous ISO year", () => {
      expect(
        get_weeks(new Date(2027, 0, 2, 12), "Jan Kowalski Nowak 2026-10-01")
      ).toEqual([42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52]);
    });

    it("should include week 53 for a pair connected in the previous year", () => {
      expect(
        get_weeks(new Date(2027, 0, 20, 12), "Jan Kowalski Nowak 2026-10-01")
      ).toEqual([1, 2, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53]);
    });

    it("should not list week 53 when the previous ISO year has 52 weeks", () => {
      expect(
        get_weeks(new Date(2026, 0, 14, 12), "Jan Kowalski Nowak 2025-12-01")
      ).toEqual([1, 2, 51, 52]);
    });

    it("should skip two weeks after connection across the turn of the year", () => {
      expect(
        get_weeks(new Date(2027, 0, 20, 12), "Jan Kowalski Nowak 2026-12-22")
      ).toEqual([1, 2]);
    });

    it("should list weeks 3-51 for a pair connected in week 1", () => {
      expect(
        get_weeks(new Date(2026, 11, 27, 12), "Jan Kowalski Nowak 2026-01-01")
      ).toEqual(Array.from({ length: 49 }, (_, i) => i + 3));
    });

    it("should list all previous weeks of the year for a pair without date", () => {
      expect(
        get_weeks(new Date(2026, 11, 27, 12), "Jan Kowalski Nowak")
      ).toEqual(Array.from({ length: 51 }, (_, i) => i + 1));
    });
  });

  describe("Pair name extraction", () => {
    it("should extract pair name from first three words", () => {
      const mockData: ClassesGroupProps[][] = [
        [
          {
            Textbox5: "Test School / Szkoła Podstawowa",
            __parsed_extra: [],
          },
          {
            Textbox5: "Headers",
            __parsed_extra: ["Data", "Para", "Status"],
          },
          {
            Textbox5: "Tydzień 40",
            __parsed_extra: [
              WEEK_40_DATE,
              "Jan Kowalski Nowak 2026-10-01",
              "spotkanie_zaakceptowane",
            ],
          },
        ],
      ];

      const result = raportGenarator(mockData);
      if (result && result[0].list.length > 0) {
        const item = result[0].list[0];
        expect(item.pair).toBe("Jan Kowalski Nowak");
      }
    });
  });

  describe("Edge cases", () => {
    it("should handle empty __parsed_extra arrays", () => {
      const mockData: ClassesGroupProps[][] = [
        [
          {
            Textbox5: "Test School / Szkoła Podstawowa",
            __parsed_extra: [],
          },
          {
            Textbox5: "Headers",
            __parsed_extra: [],
          },
          {
            Textbox5: "Tydzień 40",
            __parsed_extra: [],
          },
        ],
      ];

      const result = raportGenarator(mockData);
      expect(result?.[0]?.list).toEqual([]);
    });

    it("should filter out entries without class status", () => {
      const mockData: ClassesGroupProps[][] = [
        [
          {
            Textbox5: "Test School / Szkoła Podstawowa",
            __parsed_extra: [],
          },
          {
            Textbox5: "Headers",
            __parsed_extra: ["Data", "Para", "Status"],
          },
          {
            Textbox5: "Tydzień 40",
            __parsed_extra: [WEEK_40_DATE, "Student Name", null],
          },
        ],
      ];

      const result = raportGenarator(mockData);
      expect(result?.[0]?.list).toEqual([]);
    });

    it("should filter out entries without pair name", () => {
      const mockData: ClassesGroupProps[][] = [
        [
          {
            Textbox5: "Test School / Szkoła Podstawowa",
            __parsed_extra: [],
          },
          {
            Textbox5: "Headers",
            __parsed_extra: ["Data", "Para", "Status"],
          },
          {
            Textbox5: "Tydzień 40",
            __parsed_extra: [WEEK_40_DATE, null, "spotkanie_zaakceptowane"],
          },
        ],
      ];

      const result = raportGenarator(mockData);
      expect(result?.[0]?.list).toEqual([]);
    });
  });
});
