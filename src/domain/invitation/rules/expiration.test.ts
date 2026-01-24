import { describe, it, expect } from "vitest";
import { calcExpirationDate } from "./expiration.js";

describe("calcExpirationDate", () => {
  it("現在日時から正確に7日後の日付が返されること", () => {
    const now = new Date("2023-01-01T10:00:00Z");
    const result = calcExpirationDate(now);
    const expected = new Date("2023-01-08T10:00:00Z");

    expect(result).toEqual(expected);
  });

  it("月をまたぐ場合も正しく計算されること", () => {
    const now = new Date("2023-01-28T10:00:00Z");
    const result = calcExpirationDate(now);
    const expected = new Date("2023-02-04T10:00:00Z");

    expect(result).toEqual(expected);
  });

  it("うるう年（2月29日）をまたぐ場合も正しく計算されること", () => {
    const now = new Date("2024-02-25T10:00:00Z");
    const result = calcExpirationDate(now);
    const expected = new Date("2024-03-03T10:00:00Z");

    expect(result).toEqual(expected);
  });
});
