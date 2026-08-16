import type { Units } from "@/state/app-store";

const KG_TO_LB = 2.2046226218;

export function displayWeight(weightKg: number | null, units: Units): string {
  if (weightKg === null) return "";
  const value = units === "lb" ? weightKg * KG_TO_LB : weightKg;
  return `${Math.round(value * 10) / 10}`;
}

export function inputWeightToKg(
  value: number | null,
  units: Units,
): number | null {
  if (value === null) return null;
  return units === "lb" ? value / KG_TO_LB : value;
}
