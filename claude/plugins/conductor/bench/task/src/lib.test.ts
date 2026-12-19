import { expect, test } from "bun:test";
import { mergeIntervals, parseDuration } from "./lib";
test("merge basic", () => expect(mergeIntervals([[1,3],[2,6],[8,10]])).toEqual([[1,6],[8,10]]));
test("merge touching", () => expect(mergeIntervals([[1,3],[3,5]])).toEqual([[1,5]]));
test("parse simple", () => expect(parseDuration("1h30m")).toBe(5400000));
test("parse ms", () => expect(parseDuration("250ms")).toBe(250));
test("parse invalid", () => expect(() => parseDuration("1x")).toThrow());
