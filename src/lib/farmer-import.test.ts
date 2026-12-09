import { describe, expect, it } from "vitest";
import { MAX_IMPORT_ROWS, normalizePhone, parseCsv, planImport } from "./farmer-import";

describe("parseCsv", () => {
  it("reads quotes, semicolons, a BOM and Windows line ends", () => {
    expect(parseCsv('﻿name;kebele\r\n"Tolosa, Jr";"Gara ""Dima"""\r\n\r\n')).toEqual([
      ["name", "kebele"],
      ["Tolosa, Jr", 'Gara "Dima"'],
    ]);
  });
});

describe("normalizePhone", () => {
  it("accepts local and international forms and puts back a dropped 0", () => {
    expect(normalizePhone("0911 22 33 44")).toBe("0911223344");
    expect(normalizePhone("911223344")).toBe("0911223344");
    expect(normalizePhone("251911223344")).toBe("+251911223344");
    expect(normalizePhone("12345")).toBeNull();
  });
});

describe("planImport", () => {
  it("uses an Amharic or Afaan Oromo header in any column order", () => {
    const am = planImport("ስልክ,ቀበሌ,ስም\n0911000001,Kofale,Abebe Tola\n", []);
    expect(am.rows).toEqual([{ line: 2, name: "Abebe Tola", kebele: "Kofale", phone: "0911000001" }]);
    const om = planImport("maqaa,ganda\nChaltu Abdisa,Gara Dima\n", []);
    expect(om.rows[0]).toMatchObject({ name: "Chaltu Abdisa", kebele: "Gara Dima", phone: null });
  });

  it("without a header reads name, kebele, phone", () => {
    expect(planImport("Hawi  Jilo , Wondo Genet ,911000002", []).rows).toEqual([
      { line: 1, name: "Hawi Jilo", kebele: "Wondo Genet", phone: "0911000002" },
    ]);
  });

  it("skips bad rows with the reason and the line", () => {
    const plan = planImport("name,kebele,phone\nA,Kofale,\nLemma,,\nGirma,Kofale,123\n", []);
    expect(plan.rows).toEqual([]);
    expect(plan.problems).toEqual([
      { line: 2, problem: "name" },
      { line: 3, problem: "kebele" },
      { line: 4, problem: "phone" },
    ]);
  });

  it("skips farmers already in the book by phone or by name in the same kebele", () => {
    const known = [
      { name: "Abebe Tola", kebele: "Kofale", phone: null },
      { name: "Other", kebele: "Gara", phone: "+251911000009" },
    ];
    const plan = planImport("name,kebele,phone\nabebe  tola,KOFALE,\nNew Name,Gara,0911000009\nAbebe Tola,Gara Dima,\n", known);
    expect(plan.rows.map((r) => r.line)).toEqual([4]); // same name, other kebele is another person
    expect(plan.problems.map((p) => p.problem)).toEqual(["alreadyAFarmer", "alreadyAFarmer"]);
  });

  it("skips the second copy of a row in the same file", () => {
    const plan = planImport("Hana,Kofale,0911000003\nHana,Kofale,\nBontu,Gara,911000003\n", []);
    expect(plan.rows).toHaveLength(1);
    expect(plan.problems).toEqual([
      { line: 2, problem: "duplicateInFile" },
      { line: 3, problem: "duplicateInFile" },
    ]);
  });

  it("stops at the row limit and says so", () => {
    const csv = Array.from({ length: MAX_IMPORT_ROWS + 5 }, (_, i) => `Farmer ${i},Kofale,`).join("\n");
    const plan = planImport(csv, []);
    expect(plan.rows).toHaveLength(MAX_IMPORT_ROWS);
    expect(plan.tooMany).toBe(true);
  });
});
