"use client";

import { Check, Laptop } from "lucide-react";
import { useState, type ComponentProps } from "react";
import { Button } from "@/components/ui/button";

/**
 * For phones, where the command can't run: hands the connect page to a
 * computer through the share menu, or copies the link.
 */
export function SendLink(props: Omit<ComponentProps<typeof Button>, "onClick" | "children">) {
  const [copied, setCopied] = useState(false);

  async function send() {
    const url = `${window.location.origin}/connect?tool=claude-code`;
    if (navigator.share) {
      // Closing the share menu rejects; that isn't an error.
      await navigator.share({ title: "Make my AI countdown", url }).catch(() => undefined);
      return;
    }
    await navigator.clipboard.writeText(url).then(
      () => setCopied(true),
      () => undefined,
    );
  }

  return (
    <Button {...props} onClick={send} aria-live="polite">
      {copied ? <Check aria-hidden /> : <Laptop aria-hidden />}
      {copied ? "Link copied" : "Send this to my computer"}
    </Button>
  );
}
