import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { escapeCsvCell, serializeCsv } from "../../src/features/reports/utils/csv";

describe("Reports CSV serializer", () => {
  it("quotes commas, quotes, and newlines and blocks formula injection", () => {
    assert.equal(escapeCsvCell("Hair, Cut"), '"Hair, Cut"');
    assert.equal(escapeCsvCell('Said "hi"'), '"Said ""hi"""');
    assert.equal(escapeCsvCell("=SUM(A1:A2)"), "'=SUM(A1:A2)");
    assert.equal(escapeCsvCell("+91 98000"), "'+91 98000");
    assert.equal(escapeCsvCell(1250), "1250");
  });

  it("serializes header and data rows cleanly", () => {
    const csv = serializeCsv(
      ["Day", "Collected"],
      [
        ["2026-12-01", 1800],
        ["2026-12-02", 3200],
      ],
    );
    assert.equal(csv, "Day,Collected\n2026-12-01,1800\n2026-12-02,3200");
  });
});
