import assert from "node:assert/strict";
import { once } from "node:events";
import { test } from "node:test";
import { ApiError, createApiClient } from "../lib/api/client.mjs";
import { admin, artwork, catalogServer, mappings, options, unauthorized } from "./fixtures/catalog-api.mjs";

test("catalog requests use the /api/v1 base and return category-filtered mappings", async t => {
  const api = await fixtureClient(t);
  assert.deepEqual(await api.catalogOptions(), options);
  assert.deepEqual(await api.shopeeMappings("PUZZLE_KEYCAP"), [mappings[0]]);
  assert.deepEqual(await api.shopeeMappings("CLICKER_3D"), [mappings[1]]);
  assert.deepEqual(await api.shopeeMappings("KEYCHAIN_UV"), []);
});

test("admin login sends JSON and the admin profile uses a caller-supplied bearer token", async t => {
  const api = await fixtureClient(t);
  const session = await api.adminLogin({ email: admin.email, password: "fixture-password" });
  assert.deepEqual(session, { token: "fixture-token", user: admin });
  assert.deepEqual(await api.adminMe(session.token), admin);
  assert.deepEqual(await api.catalogOptions(), options);
});

test("contract errors keep the backend code, status, message and details", async t => {
  const api = await fixtureClient(t);
  await assert.rejects(api.adminMe("invalid-token"), error => {
    assert(error instanceof ApiError);
    assert.equal(error.status, 401);
    assert.equal(error.code, unauthorized.code);
    assert.equal(error.message, unauthorized.message);
    assert.deepEqual(error.details, unauthorized.details);
    return true;
  });
});

test("unconfigured and invalid base URLs are reported without making requests", async () => {
  const unset = createApiClient("");
  assert.equal(unset.configured, false);
  await assert.rejects(unset.catalogOptions(), { code: "API_UNCONFIGURED" });
  await assert.rejects(createApiClient("invalid").catalogOptions(), { code: "API_INVALID_URL" });
});

test("transport failures use ApiError when no response is available", async t => {
  t.mock.method(globalThis, "fetch", async () => { throw new TypeError("Failed to fetch"); });
  const api = createApiClient("http://127.0.0.1:4000/api/v1");
  await assert.rejects(api.catalogOptions(), error => {
    assert(error instanceof ApiError);
    assert.equal(error.code, "API_UNREACHABLE");
    assert.equal(error.status, undefined);
    return true;
  });
});

test("request cancellation still propagates the caller's abort reason", async t => {
  const api = await fixtureClient(t);
  const reason = new DOMException("Stopped by caller", "AbortError");
  await assert.rejects(api.catalogOptions(AbortSignal.abort(reason)), error => error === reason);
});

test("artwork upload sends the multipart file and background selection and reads the UV recommendation", async t => {
  const api = await fixtureClient(t);
  const motif = new File(["png"], "motif.png", { type: "image/png" });
  assert.deepEqual(await api.uploadArtwork(motif, false), artwork);
  await assert.rejects(api.uploadArtwork(motif, true), { code: "INVALID_FILE", status: 400 });
});

async function fixtureClient(t) {
  const server = catalogServer().listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise(resolve => server.close(resolve)));
  return createApiClient(`http://127.0.0.1:${server.address().port}/api/v1/`);
}
