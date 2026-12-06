import { describe, expect, it } from "vitest";
import { addedActual, savingsCapacity, savingsMonths, savingsProgress } from "./budget-savings";

describe("Privatbudgetens sparberäkningar", () => {
  it("adderar 175 till tidigare utfall, inte till grundbudgeten", () => {
    expect(addedActual(300, 175)).toBe(475);
  });
  it("börjar en tom utfallsruta på noll", () => {
    expect(addedActual(null, 175)).toBe(175);
  });
  it("avvisar negativa eller tomma tillägg", () => {
    expect(() => addedActual(300, -175)).toThrow();
    expect(() => addedActual(300, 0)).toThrow();
  });
  it("mäter framsteg från faktiskt sparat, med högst 100 procent", () => {
    expect(savingsProgress(4000, 1000)).toBe(25);
    expect(savingsProgress(4000, 5000)).toBe(100);
  });
  it("räknar spartid utan att kalla planerade pengar sparade", () => {
    expect(savingsMonths(4000, 1000, 1000)).toBe(3);
    expect(savingsMonths(4000, 1000, 0)).toBeNull();
    expect(savingsMonths(4000, 4000, 0)).toBe(0);
  });
  it("minskar sparutrymmet när budgeten går minus", () => {
    expect(savingsCapacity(1000, -300)).toBe(700);
    expect(savingsCapacity(1000, -1500)).toBe(0);
  });
});