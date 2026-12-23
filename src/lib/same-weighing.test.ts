import { describe, expect, it } from "vitest";
import type { QueuedRow } from "@/lib/offline/purchase-queue";
import { alreadyWeighed } from "./same-weighing";

const now = { farmerId: "f1", grade: "Red cherry", kg: 42.5, day: "2026-12-23" };
const rows = [{ farmerId: "f1", grade: "Red cherry", kg: 42.5 }];
const queued = (more: object) => ({ clientRef: "x", userId: "u", tenantId: "t", farmer: "f1", farmerName: "A", grade: "g", gradeName: "Red cherry", kg: 42.5, price: 95, moisture: "", day: "2026-12-23", createdAt: 0, status: "pending", attempts: 0, ...more }) as QueuedRow;

describe("the same sacks written down twice", () => {
  it("sees them on the server's list and on the phone", () => {
    expect(alreadyWeighed(now, { day: "2026-12-23", rows }, [])).toBe(true);
    expect(alreadyWeighed(now, { day: "2026-12-23", rows: [] }, [queued({})])).toBe(true);
  });
  it("is quiet for another farmer, grade, weight or day", () => {
    for (const other of [{ farmerId: "f2" }, { grade: "Dried cherry" }, { kg: 42.6 }]) expect(alreadyWeighed({ ...now, ...other }, { day: "2026-12-23", rows }, [queued({})])).toBe(false);
    expect(alreadyWeighed(now, { day: "2026-12-22", rows }, [queued({ day: "2026-12-22" })])).toBe(false);
    expect(alreadyWeighed(now, { day: "2026-12-23", rows: [] }, [queued({ type: "money" })])).toBe(false);
  });
});
