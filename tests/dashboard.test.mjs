import assert from "node:assert/strict";
import { test } from "node:test";
import { formatDate, rupiah } from "../lib/dashboard.ts";
import { artworkPng } from "../scripts/mock-fixtures.mjs";

test("production labels use Indonesian rupiah and Jakarta dates", () => {
  assert.match(rupiah(38000), /^Rp\s38\.000$/);
  assert.equal(formatDate("2026-12-05T19:00:00.000Z"), "6 Des 2026");
});

test("the fixture serves distinct 449px PNG artwork and alignment overlay", () => {
  const art = artworkPng(false);
  const overlay = artworkPng(true);
  assert.equal(overlay.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
  assert.equal(overlay.readUInt32BE(16), 449);
  assert.equal(overlay.readUInt32BE(20), 449);
  assert.notDeepEqual(art, overlay);
});
