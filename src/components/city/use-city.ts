"use client";

import { useMemo } from "react";
import { buildCity } from "@/lib/city/city";
import { buildShow } from "@/lib/countdown/show";
import { sampleRecords } from "@/lib/sample";
import { useTokAi } from "@/lib/store";

/** The person's own city when they have one, otherwise a sample. */
export function useCity(year: number) {
  const { own } = useTokAi();
  return useMemo(() => {
    const mine = buildShow(own, year);
    const show = mine ?? buildShow(sampleRecords(), year);
    return show && { show, city: buildCity(show), mine: mine !== null };
  }, [own, year]);
}
