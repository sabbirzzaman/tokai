"use client";

import { useRouter } from "next/navigation";
import type { ComponentProps } from "react";
import { Button } from "@/components/ui/button";
import { setSample } from "@/lib/store";

export function SampleButton({
  children = "Try it with sample data",
  ...props
}: Omit<ComponentProps<typeof Button>, "onClick">) {
  const router = useRouter();
  return (
    <Button
      {...props}
      onClick={() => {
        setSample(true);
        router.push("/stats");
      }}
    >
      {children}
    </Button>
  );
}
