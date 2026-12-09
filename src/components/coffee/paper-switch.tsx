import Link from "next/link";
import { cn } from "@/lib/utils";

export const PAPERS = [58, 80] as const;
export type Paper = (typeof PAPERS)[number];

/** Reads `?paper=80` from a receipt page's address; anything else is the 58 mm roll. */
export function paperFromParam(value: string | undefined): Paper {
  return value === "80" ? 80 : 58;
}

/** 58 / 80 mm choice above a receipt; the choice lives in the address so a reload keeps it. */
export function PaperSwitch({ href, paper, label }: { href: string; paper: Paper; label: string }) {
  return (
    <nav aria-label={label} className="flex items-center gap-2 print:hidden">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="inline-flex rounded-md border bg-card p-0.5">
        {PAPERS.map((p) => (
          <Link
            key={p}
            href={p === 58 ? href : `${href}${href.includes("?") ? "&" : "?"}paper=${p}`}
            replace
            scroll={false}
            aria-current={p === paper ? "true" : undefined}
            className={cn(
              "num inline-flex min-h-11 items-center rounded-sm px-3 text-sm font-semibold",
              p === paper ? "bg-primary text-primary-foreground" : "text-foreground",
            )}
          >
            {p} mm
          </Link>
        ))}
      </span>
    </nav>
  );
}
