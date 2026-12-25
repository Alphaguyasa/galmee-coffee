import { describe, expect, it, vi } from "vitest";
import { matchFarmers, resolveScan, type CardReply, type ScanFarmer } from "./card-scan";

const OLD = "0123456789abcdef01234567";
const CODE = "3f9a0c1d2e4b5a6978c0d1e2";
const abebe: ScanFarmer = { id: "a", no: 42, name: "Abebe Kebede", kebele: "Aleta", phone: "0911420000", cardCode: CODE };
const abeba: ScanFarmer = { id: "b", no: 7, name: "Abeba Kebede", kebele: "Aleta", phone: "0911000042", cardCode: OLD };
const cached = [abeba, abebe];
const found = (farmer: ScanFarmer, due: number): CardReply => ({ ok: true, card: { farmer: { id: farmer.id, no: farmer.no, name: farmer.name, kebele: farmer.kebele, phone: farmer.phone }, due } });

describe("scanning a farmer card", () => {
  it("loads exactly the farmer whose card it is, with what is due", async () => {
    const lookup = vi.fn(async () => found(abebe, -500));
    expect(await resolveScan(` ${CODE}\n`, { cached, online: true, lookup })).toMatchObject({ kind: "found", farmer: { id: "a", name: "Abebe Kebede" }, due: -500 });
    expect(lookup).toHaveBeenCalledWith(CODE);
  });

  it("refuses a replaced card even when the phone still remembers it", async () => {
    expect(await resolveScan(OLD, { cached, online: true, lookup: async () => ({ ok: true, card: null }) })).toEqual({ kind: "unknown" });
  });

  it("works with no network from the list on the phone, without an amount", async () => {
    const lookup = vi.fn();
    expect(await resolveScan(CODE, { cached, online: false, lookup })).toEqual({ kind: "found", farmer: abebe, due: null });
    expect(await resolveScan("f".repeat(24), { cached, online: false, lookup })).toEqual({ kind: "offline_unknown" });
    expect(lookup).not.toHaveBeenCalled();
  });

  it("falls back to the phone when the request fails, is refused or takes too long", async () => {
    const failing = [
      async () => { throw new TypeError("Failed to fetch"); },
      async (): Promise<CardReply> => ({ ok: false, error: "rate_limited" }),
      () => new Promise<CardReply>(() => {}),
    ];
    for (const lookup of failing) {
      expect(await resolveScan(CODE, { cached, online: true, lookup, timeoutMs: 5 })).toEqual({ kind: "found", farmer: abebe, due: null });
    }
    expect(await resolveScan(CODE, { cached: [], online: true, lookup: failing[0] })).toEqual({ kind: "offline_unknown" });
    expect(await resolveScan(CODE, { cached: [], online: true, lookup: failing[1] })).toEqual({ kind: "failed" });
  });

  it("does not ask the server about other QR codes", async () => {
    const lookup = vi.fn();
    for (const other of ["https://example.com/pay", "F-0042", ""]) expect(await resolveScan(other, { cached, online: true, lookup })).toEqual({ kind: "not_card" });
    expect(lookup).not.toHaveBeenCalled();
  });
});

describe("typing a farmer", () => {
  it("puts the farmer with that number first, before phone matches", () => {
    expect(matchFarmers(cached, "42", 6).map((f) => f.id)).toEqual(["a", "b"]);
    expect(matchFarmers(cached, "F-0042", 6).map((f) => f.id)).toEqual(["a"]);
  });

  it("matches name, kebele and phone, and caps the list", () => {
    expect(matchFarmers(cached, "abeba", 6).map((f) => f.id)).toEqual(["b"]);
    expect(matchFarmers(cached, "aleta", 1)).toHaveLength(1);
    expect(matchFarmers(cached, "  ", 6)).toEqual([]);
  });

  it("finds a phone however it is written", () => {
    const farmers: ScanFarmer[] = [
      { id: "x", no: 1, name: "Abdi", kebele: "Aleta", phone: "0911234567" },
      { id: "y", no: 2, name: "Sara", kebele: "Aleta", phone: "+251922234567" },
    ];
    expect(matchFarmers(farmers, "+251 911 234 567", 6).map((f) => f.id)).toEqual(["x"]);
    expect(matchFarmers(farmers, "0922 23", 6).map((f) => f.id)).toEqual(["y"]);
  });
});
