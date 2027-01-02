import assert from "node:assert/strict";
import { test } from "node:test";
import parse from "./parse.ts";

test("simple string", () => {
  assert.equal(parse('"test"'), "test");
});

test("Date", () => {
  const date = parse('"2016-12-24T00:00:00.000Z"');
  assert.ok(date instanceof Date);
  assert.equal(date.getTime(), new Date("2016-12-24").getTime());
});

test("Date keeps milliseconds", () => {
  const date = parse('"2020-01-01T10:00:00.123Z"');
  assert.ok(date instanceof Date);
  assert.equal(date.toISOString(), "2020-01-01T10:00:00.123Z");
});

test("Date with year below 100 keeps its year", () => {
  const date = parse('"0050-06-15T12:00:00.000Z"');
  assert.ok(date instanceof Date);
  assert.equal(date.toISOString(), "0050-06-15T12:00:00.000Z");
});
