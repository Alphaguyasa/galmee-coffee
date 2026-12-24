"use client";

import { useState } from "react";
import { LocateFixed } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { placeText, readPlace } from "@/lib/plots";

type Finding = "idle" | "looking" | "denied" | "failed";

/** The place of a field: from the phone while standing in it, or typed from a map. Works without a network, GPS needs none. */
export function PlotPlace() {
  const t = useTranslations("plots");
  const [place, setPlace] = useState("");
  const [accuracy, setAccuracy] = useState<number | null>(null);
  const [state, setState] = useState<Finding>("idle");

  function find() {
    if (!navigator.geolocation) return setState("failed");
    setState("looking");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setPlace(placeText({ lat: coords.latitude, lng: coords.longitude }));
        setAccuracy(Math.round(coords.accuracy));
        setState("idle");
      },
      (e) => setState(e.code === e.PERMISSION_DENIED ? "denied" : "failed"),
      { enableHighAccuracy: true, timeout: 45_000, maximumAge: 0 },
    );
  }

  return (
    <div className="grid gap-2">
      <Button type="button" variant="outline" size="lg" className="h-auto min-h-12 whitespace-normal" disabled={state === "looking"} aria-busy={state === "looking"} onClick={find}>
        <LocateFixed aria-hidden />
        {t(state === "looking" ? "looking" : "find")}
      </Button>
      <Label htmlFor="plot-place">{t("place")}</Label>
      <Input
        id="plot-place"
        name="place"
        autoComplete="off"
        required
        maxLength={60}
        placeholder="7.061234, 38.476543"
        value={place}
        onChange={(e) => {
          setPlace(e.target.value);
          setAccuracy(null);
        }}
        className="num"
      />
      <input type="hidden" name="accuracy" value={accuracy ?? ""} />
      <p role="status" className="text-sm text-muted-foreground empty:hidden">
        {state === "denied" ? t("denied") : state === "failed" ? t("failed") : accuracy !== null ? t(accuracy > 30 ? "roughly" : "exactly", { m: accuracy }) : place.trim().length > 8 && !readPlace(place) ? t("notHere") : ""}
      </p>
    </div>
  );
}
