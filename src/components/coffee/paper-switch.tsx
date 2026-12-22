import Link from "next/link";
import { cn } from "@/lib/utils";

export const PAPERS = [58, 80] as const;
export type Paper = (typeof PAPERS)[number];

/** Reads `?paper=80` from a receipt page's address; anything else is the 58 mm roll. */
export function paperFromParam(value: string | undefined): Paper {
  return value === "80" ? 80 : 58;
}

export type CardPaper = "80" | "a6";

/** Farmer cards print on the 80 mm roll or, with `?paper=a6`, one per A6 page for laminating. */
export function cardPaperFromParam(value: string | undefined): CardPaper {
  return value === "a6" ? "a6" : "80";
}

/** A row of choices above a printed page; the choice lives in the address so a reload keeps it. */
export function LinkSwitch({ label, options }: { label: string; options: { href: string; text: string; current: boolean }[] }) {
  return (
    <nav aria-label={label} className="flex flex-wrap items-center gap-2 print:hidden">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="inline-flex flex-wrap rounded-md border bg-card p-0.5">
        {options.map((o) => (
          <Link
            key={o.href}
            href={o.href}
            replace
            scroll={false}
            aria-current={o.current ? "true" : undefined}
            className={cn(
              "num inline-flex min-h-11 min-w-11 items-center justify-center rounded-sm px-3 text-sm font-semibold",
              o.current ? "bg-primary text-primary-foreground" : "text-foreground",
            )}
          >
            {o.text}
          </Link>
        ))}
      </span>
    </nav>
  );
}

/** 58 / 80 mm choice above a receipt. */
export function PaperSwitch({ href, paper, label }: { href: string; paper: Paper; label: string }) {
  return (
    <LinkSwitch
      label={label}
      options={PAPERS.map((p) => ({ href: p === 58 ? href : `${href}${href.includes("?") ? "&" : "?"}paper=${p}`, text: `${p} mm`, current: p === paper }))}
    />
  );
}
