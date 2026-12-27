"use client";

import { Analytics, type BeforeSendEvent } from "@vercel/analytics/next";
import { visitUrl } from "@/lib/visit-url";

const onlyThePage = (event: BeforeSendEvent) => ({ ...event, url: visitUrl(event.url) });

/** Counts page visits with Vercel Web Analytics: no cookies, and never any stats. */
export function VisitCount() {
  return <Analytics beforeSend={onlyThePage} />;
}
