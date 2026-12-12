import assert from "node:assert/strict";
import { test } from "node:test";
import { ApiError, createApiClient } from "../lib/api/client.mjs";

const token = "fixture-token";
const base = "https://api.example.test/api/v1";
const envelope = data => Response.json({ success: true, data });

function fixture(t, requests) {
  let index = 0;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    const [path, method, body, response] = requests[index++];
    assert.equal(url.href, base + path);
    assert.equal(options.method, method);
    assert.equal(options.headers.get("Authorization"), "Bearer " + token);
    assert.equal(options.credentials, "omit");
    assert.equal(options.redirect, "error");
    assert.deepEqual(options.body ? JSON.parse(options.body) : undefined, body);
    return response;
  });
  t.after(() => assert.equal(index, requests.length));
  return createApiClient(base);
}

test("lists designs with contract filters and reads details", async t => {
  const page = { items: [], total: 0, page: 2, limit: 20 };
  const design = { designCode: "GFT-ABCDEF" };
  const api = fixture(t, [
    ["/admin/designs?search=Logo+%26+Kucing&category=CLICKER_2D_UV&reviewStatus=PENDING_REVIEW&page=2&limit=20", "GET", undefined, envelope(page)],
    ["/admin/designs/GFT-ABCDEF", "GET", undefined, envelope(design)],
  ]);
  assert.deepEqual(await api.adminDesigns(token, { search: "Logo & Kucing", category: "CLICKER_2D_UV", reviewStatus: "PENDING_REVIEW", page: 2, limit: 20 }), page);
  assert.deepEqual(await api.adminDesign(token, design.designCode), design);
});

test("PATCHes reviews and creates, lists, and updates Shopee mappings", async t => {
  const review = { reviewStatus: "VERIFIED_DIGITAL", digitalCheckPassed: true, physicalTestStatus: "NOT_TESTED" };
  const mapping = { category: "CLICKER_3D", variantKey: "clicker-3d", variantLabel: "Clicker 3D", priceIdr: 38000, shopeeUrl: "https://shopee.co.id/gifteryart", isSimulated: true };
  const updated = { priceIdr: 42000, isSimulated: false };
  const api = fixture(t, [
    ["/admin/designs/GFT-ABCDEF/review", "PATCH", review, envelope({})],
    ["/admin/shopee-mappings", "POST", mapping, envelope({ id: "map/1" })],
    ["/admin/shopee-mappings", "GET", undefined, envelope([{ ...mapping, id: "map/1" }])],
    ["/admin/shopee-mappings/map%2F1", "PATCH", updated, envelope({})],
  ]);
  await api.adminReview(token, "GFT-ABCDEF", review);
  await api.adminCreateShopeeMapping(token, mapping);
  assert.deepEqual(await api.adminShopeeMappings(token), [{ ...mapping, id: "map/1" }]);
  await api.adminUpdateShopeeMapping(token, "map/1", updated);
});

test("downloads streamed files or signed URLs and rejects unsafe URLs", async t => {
  const route = "/admin/designs/GFT-ABCDEF/assets/ast%2F1/download";
  const api = fixture(t, [
    [route, "GET", undefined, new Response("3mf", { headers: { "Content-Type": "model/3mf", "Content-Disposition": 'attachment; filename="base.3mf"' } })],
    [route, "GET", undefined, envelope({ url: "https://assets.example.test/overlay.png?sig=123" })],
    [route, "GET", undefined, envelope({ url: "javascript:alert(1)" })],
  ]);
  const file = await api.adminAssetDownload(token, "GFT-ABCDEF", "ast/1");
  assert.equal(await file.blob.text(), "3mf");
  assert.deepEqual(await api.adminAssetDownload(token, "GFT-ABCDEF", "ast/1"), { url: "https://assets.example.test/overlay.png?sig=123" });
  await assert.rejects(api.adminAssetDownload(token, "GFT-ABCDEF", "ast/1"), { code: "API_INVALID_RESPONSE" });
});

test("preserves authorization, unknown-code and forbidden errors", async t => {
  const api = fixture(t, [
    ["/admin/designs/GFT-ABCDEF", "GET", undefined, Response.json({ success: false, error: { code: "DESIGN_NOT_FOUND", message: "Kode tidak ditemukan." } }, { status: 404 })],
    ["/admin/shopee-mappings", "GET", undefined, Response.json({ success: false, error: { code: "FORBIDDEN", message: "Akses ditolak." } }, { status: 403 })],
    ["/admin/designs", "GET", undefined, Response.json({ success: false, error: { code: "UNAUTHORIZED", message: "Sesi berakhir." } }, { status: 401 })],
  ]);
  await assert.rejects(api.adminDesign(token, "GFT-ABCDEF"), error => error instanceof ApiError && error.code === "DESIGN_NOT_FOUND" && error.status === 404);
  await assert.rejects(api.adminShopeeMappings(token), { code: "FORBIDDEN", status: 403 });
  await assert.rejects(api.adminDesigns(token), { code: "UNAUTHORIZED", status: 401 });
  await assert.rejects(api.adminDesigns(" "), { code: "UNAUTHORIZED" });
});
