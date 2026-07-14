import { LightingSystem } from "./lighting";
import { test, expect } from "vitest";

test("charge sets full light and clamps at 1", () => {
  const l = new LightingSystem(4, 4);
  l.charge(1, 1);
  expect(l.get(1, 1)).toBe(1);
  l.charge(1, 1, 5);
  expect(l.get(1, 1)).toBe(1);
});

test("get out of bounds returns 0", () => {
  const l = new LightingSystem(4, 4);
  expect(l.get(-1, 0)).toBe(0);
  expect(l.get(4, 0)).toBe(0);
});

test("decay reduces energy toward zero and never below zero", () => {
  const l = new LightingSystem(4, 4);
  l.charge(0, 0);
  l.decay(1, 0.3); // 0.3/sec for 1 sec
  expect(l.get(0, 0)).toBeCloseTo(0.7, 5);
  l.decay(10, 0.3);
  expect(l.get(0, 0)).toBe(0);
});

test("chargeRadial falls off to zero at radius", () => {
  const l = new LightingSystem(10, 10);
  l.chargeRadial(5, 5, 2);
  expect(l.get(5, 5)).toBe(1);
  expect(l.get(7, 5)).toBeCloseTo(0, 5); // exactly at radius
  expect(l.get(6, 5)).toBeGreaterThan(0);
});

test("isLit respects threshold", () => {
  const l = new LightingSystem(4, 4);
  l.charge(2, 2, 0.03);
  expect(l.isLit(2, 2)).toBe(false);
  l.charge(2, 2, 0.1);
  expect(l.isLit(2, 2)).toBe(true);
});
