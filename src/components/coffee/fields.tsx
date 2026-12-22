"use client";

import { useLocale } from "next-intl";
import type { Locale } from "@/i18n/config";
import { EthDayField } from "@/components/galmee/eth-day-field";
import { Label } from "@/components/ui/label";

export const selectClass =
  "h-12 w-full rounded-md border border-input bg-card px-3 text-base outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50";

/**
 * A day picked in the Ethiopian calendar (shared kit field); the form gets the Gregorian day under `name`.
 * With no day yet the field starts empty with "Pick a day", and the server asks for it if it is still missing.
 */
export function DateField({ name, label, defaultValue, min, id }: { name: string; label: string; defaultValue: string; min?: string; id?: string }) {
  const locale = useLocale() as Locale;
  return (
    <div id={id}>
      <EthDayField name={name} label={label} lang={locale} defaultValue={defaultValue} min={min} required={Boolean(defaultValue)} />
    </div>
  );
}

export function SelectField({
  id,
  name,
  label,
  defaultValue,
  options,
}: {
  /** Needed when the same field is on the page more than once. */
  id?: string;
  name: string;
  label: string;
  defaultValue?: string;
  options: { value: string; label: string }[];
}) {
  return (
    <div className="grid gap-2">
      <Label htmlFor={id ?? name}>{label}</Label>
      <select id={id ?? name} name={name} defaultValue={defaultValue} className={selectClass}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}
