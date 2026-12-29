import { getISOWeek } from "date-fns";
import { ClassesGroupProps, ClassStatus, Item } from "@/types";
import {
  is_string,
  is_class_status,
  get_status_color,
  getPreviousYearWeeks,
} from "@/lib/utils";

/**
 * Main report generator function
 * Transforms raw CSV data into structured report grouped by school
 * Deduplicates schools if same school appears in multiple CSV files
 */
export function raportGenarator(jsonResult: ClassesGroupProps[][] | null) {
  if (!jsonResult) return null;
  const sortedList = jsonResult.map((list) => {
    // Get school name
    const title = getTitles(list);
    // First two elements are: School name and line with headers, so we skip them
    const cleanList = list.length > 2 ? getList(list.slice(2)) : [];
    return { title, list: cleanList };
  });

  // Deduplicate schools by title using Map for O(1) lookup
  const schools_map = new Map<string, { title: string; list: ReturnType<typeof getList> }>();

  sortedList.forEach((current) => {
    const existing = schools_map.get(current.title);

    if (existing) {
      // Merge lists: combine pairs, merge weekItems for duplicate pairs
      const pairs_map = new Map<string, ReturnType<typeof getList>[number]>();

      // Index existing pairs
      existing.list.forEach((pair) => {
        pairs_map.set(pair.pair, pair);
      });

      // Merge or add new pairs
      current.list.forEach((new_pair) => {
        const existing_pair = pairs_map.get(new_pair.pair);

        if (existing_pair) {
          // Every file lists all weeks, so a week without a card must not hide one from another file
          const weeks_map = new Map(existing_pair.fullWeeks.map((w) => [w.week, w]));
          new_pair.fullWeeks.forEach((w) => {
            if (!weeks_map.get(w.week)?.check) weeks_map.set(w.week, w);
          });
          pairs_map.set(new_pair.pair, {
            ...existing_pair,
            fullWeeks: Array.from(weeks_map.values())
          });
        } else {
          // Add new pair
          pairs_map.set(new_pair.pair, new_pair);
        }
      });

      // Update existing school with merged pairs
      schools_map.set(current.title, {
        ...existing,
        list: Array.from(pairs_map.values())
      });
    } else {
      // Add new school
      schools_map.set(current.title, current);
    }
  });

  // Sort fullWeeks for all pairs after all merges are done
  const deduplicated = Array.from(schools_map.values());
  deduplicated.forEach((school) => {
    school.list.forEach((pair) => {
      pair.fullWeeks.sort((a, b) => a.week - b.week);
    });
  });

  return deduplicated;
}

function getTitles(list: ClassesGroupProps[]) {
  // School name is in the first element of the list
  return list[0].Textbox5.split("\r")[0].replace(" / Szkoła Podstawowa", "");
}

function getList(list: ClassesGroupProps[]) {
  const clearList = list
    // Move all data to from __parsed_extra to main object
    .map((e) => {
      const date_value = e.__parsed_extra?.[0];
      const pair_value = e.__parsed_extra?.[1];
      const class_value = e.__parsed_extra?.[2];

      return {
        week: e.Textbox5,
        date: is_string(date_value) ? date_value : null,
        pair: is_string(pair_value) ? pair_value : null,
        class: is_class_status(class_value) ? class_value : null,
      };
    })
    // Filter out all empty elements
    .filter(
      (
        e
      ): e is {
        week: string;
        date: string | null;
        pair: string;
        class: ClassStatus;
      } => !!e.class && !!e.pair
    )
    // Connect pairs with classes weeks
    .reduce((acc: Item[], curr) => {
      const weekNumber = getISOWeek(curr.date || new Date());
      const existingPair = acc.find((item) => item.pair === curr.pair);

      if (existingPair) {
        if (!existingPair.classes.some((c) => c.week === weekNumber)) {
          existingPair.classes.push({
            week: weekNumber,
            status: curr.class,
            status_color: get_status_color(curr.class),
          });
        }
      } else {
        const lastPart = curr.pair.split(" ").pop();
        acc.push({
          pair: curr.pair,
          connected: Number(getISOWeek(lastPart || new Date())),
          classes: [
            {
              week: weekNumber,
              status: curr.class,
              status_color: get_status_color(curr.class),
            },
          ],
        });
      }
      return acc;
    }, [])
    .map((item) => ({
      // Clean up pair name
      pair: item.pair.split(" ").slice(0, 3).join(" "),
      // Get all weeks for the pair
      fullWeeks: getWeeksArray(item).map((week) => ({
        week,
        check: item.classes.some((c) => c.week === week),
        status: item.classes.find((c) => c.week === week)?.status || null,
        status_color:
          item.classes.find((c) => c.week === week)?.status_color || "red",
      })),
      connected: item.connected,
    }));

  return clearList;
}

function getWeekRange(from: number, to: number) {
  return Array.from({ length: to - from + 1 }, (_, i) => from + i);
}

function getWeeksArray({ connected }: Item) {
  const today = new Date();
  const currentWeek = getISOWeek(today);
  const previousWeek = currentWeek - 1;

  if (Number.isNaN(connected)) return getWeekRange(1, previousWeek);

  // Cards are not expected in the connection week and the one after it
  const skippedWeeks = 2;

  if (connected <= currentWeek) {
    return getWeekRange(connected, previousWeek).slice(skippedWeeks);
  }

  return [
    ...getWeekRange(connected, getPreviousYearWeeks(today)),
    ...getWeekRange(1, previousWeek),
  ].slice(skippedWeeks);
}
