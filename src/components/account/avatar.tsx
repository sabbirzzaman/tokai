import type { Account } from "@/lib/account-session";
import { cn } from "@/lib/utils";

/** The person's GitHub picture, or their first letter. The name is always next to it. */
export function Avatar({ account, className }: { account: Account; className?: string }) {
  const shape = cn("shrink-0 rounded-[4px] bg-line", className);
  return account.picture ? (
    // eslint-disable-next-line @next/next/no-img-element -- already small, and on GitHub's servers
    <img
      src={account.picture}
      alt=""
      referrerPolicy="no-referrer"
      className={cn(shape, "object-cover")}
    />
  ) : (
    <span aria-hidden className={cn(shape, "grid place-items-center font-semibold uppercase")}>
      {[...account.name][0]}
    </span>
  );
}
