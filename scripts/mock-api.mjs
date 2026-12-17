import { createServer } from "node:http";
import { randomUUID } from "node:crypto";
import { artworkPng, designs, mappings } from "./mock-fixtures.mjs";

if (process.env.NODE_ENV === "production") throw new Error("Mock API is for local development only.");

const port = Number(process.env.MOCK_API_PORT ?? 4000);
const origin = process.env.CORS_ORIGIN ?? "http://localhost:3000";
const accounts = [
  { id: "fixture-admin", email: "admin@gifteryart.test", name: "Admin Giftery Art", role: "ADMIN" },
  { id: "fixture-operator", email: "operator@gifteryart.test", name: "Operator Produksi", role: "OPERATOR" },
];
const sessions = new Map();
const overlay = artworkPng(true);
const artwork = artworkPng(false);
const prefix = "/api/v1/admin";
const ok = (res, data, status = 200) => res.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify({ success: true, data }));
const fail = (res, status, code, message) => res.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify({ success: false, error: { code, message } }));
const unauthorized = res => fail(res, 401, "UNAUTHORIZED", "Email, kata sandi, atau sesi tidak valid.");
const notFound = res => fail(res, 404, "NOT_FOUND", "Endpoint tidak ditemukan.");
const invalid = res => fail(res, 422, "VALIDATION_ERROR", "Data yang dikirim tidak valid.");

async function readJson(req) {
  let text = "";
  for await (const chunk of req) {
    text += chunk;
    if (text.length > 16000) throw new Error("Body too large");
  }
  return JSON.parse(text);
}

function sendFile(res, name, type, data) {
  res.writeHead(200, { "Content-Type": type, "Content-Disposition": `attachment; filename="${name}"` }).end(data);
}

const server = createServer(async (req, res) => {
  res.setHeader("Vary", "Origin");
  res.setHeader("Cache-Control", "no-store");
  if (req.headers.origin === origin) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, PATCH, OPTIONS");
  }
  const method = req.method;
  if (method === "OPTIONS") return res.writeHead(204).end();
  const url = new URL(req.url, `http://localhost:${port}`);
  if (url.pathname === "/fixtures/alignment-overlay.png" && method === "GET") {
    return sendFile(res, "alignment-overlay.png", "image/png", overlay);
  }
  if (url.pathname === "/fixtures/preview.png" && method === "GET") {
    return sendFile(res, "preview.png", "image/png", artwork);
  }
  const path = url.pathname;
  try {
    if (path === prefix + "/auth/login" && method === "POST") {
      const { email, password } = await readJson(req);
      const user = accounts.find(account => account.email === email);
      if (!user || password !== "giftery-demo") return unauthorized(res);
      const token = randomUUID();
      sessions.set(token, user);
      return ok(res, { token, user });
    }
    if (!path.startsWith(prefix + "/")) return notFound(res);
    const user = sessions.get(req.headers.authorization?.match(/^Bearer (.+)$/)?.[1]);
    if (!user) return unauthorized(res);
    if (path === prefix + "/auth/me" && method === "GET") return ok(res, user);

    if (path === prefix + "/designs" && method === "GET") {
      const { searchParams: query } = url;
      const search = (query.get("search") ?? "").toLowerCase();
      const category = query.get("category");
      const reviewStatus = query.get("reviewStatus");
      const page = Number(query.get("page") ?? 1), limit = Number(query.get("limit") ?? 20);
      if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1) return invalid(res);
      const filtered = designs.filter(design => (!category || design.category === category) && (!reviewStatus || design.reviewStatus === reviewStatus)
        && [design.designCode, design.title].some(value => value.toLowerCase().includes(search)));
      const items = filtered.slice((page - 1) * limit, page * limit).map(({ id, designCode, category, status, reviewStatus, title, approvedAt }) => ({
        id, designCode, category, status, reviewStatus, title, approvedAt,
      }));
      return ok(res, { items, total: filtered.length, page, limit });
    }
    const designPath = path.match(/^\/api\/v1\/admin\/designs\/([^/]+)(?:\/(review)|\/assets\/([^/]+)\/download)?$/);
    if (designPath) {
      const [, code, review, assetId] = designPath;
      const design = designs.find(item => item.designCode === decodeURIComponent(code));
      if (!design) return fail(res, 404, "DESIGN_NOT_FOUND", "Kode desain tidak ditemukan.");
      if (!review && !assetId && method === "GET") return ok(res, design);
      if (review && method === "PATCH") {
        const { reviewStatus, physicalTestStatus, digitalCheckPassed, notes } = await readJson(req);
        if (!["PENDING_REVIEW", "VERIFIED_DIGITAL", "VERIFIED_PHYSICAL", "NEEDS_CLARIFICATION", "PRINTED"].includes(reviewStatus)
          || !["NOT_TESTED", "PASSED", "FAILED"].includes(physicalTestStatus) || typeof digitalCheckPassed !== "boolean") return invalid(res);
        design.reviewLogs.unshift({ id: randomUUID(), fromStatus: design.reviewStatus, toStatus: reviewStatus, physicalTestStatus, digitalCheckPassed, notes: notes || null, createdAt: new Date().toISOString() });
        design.reviewStatus = reviewStatus;
        return ok(res, design);
      }
      if (assetId && method === "GET") {
        const asset = design.assets.find(item => item.id === decodeURIComponent(assetId));
        if (!asset) return notFound(res);
        if (asset.assetType === "ALIGNMENT_OVERLAY") return ok(res, { url: `http://localhost:${port}/fixtures/alignment-overlay.png` });
        if (asset.assetType === "PREVIEW_PNG") return ok(res, { url: `http://localhost:${port}/fixtures/preview.png` });
        if (asset.assetType === "UV_IMAGE") return sendFile(res, asset.fileName, "image/png", artwork);
        return sendFile(res, asset.fileName, "model/3mf", "Fixture placeholder; not for production.\n");
      }
    }
    const mappingPath = path.match(/^\/api\/v1\/admin\/shopee-mappings(?:\/([^/]+))?$/);
    if (mappingPath) {
      if (user.role !== "ADMIN") return fail(res, 403, "FORBIDDEN", "Pemetaan Shopee hanya tersedia bagi admin.");
      const id = mappingPath[1] && decodeURIComponent(mappingPath[1]);
      if (!id && method === "GET") return ok(res, mappings);
      if (!id && method === "POST") {
        const { category, variantKey, variantLabel, priceIdr, shopeeUrl, isSimulated } = await readJson(req);
        if (!category || !variantKey || mappings.some(item => item.variantKey === variantKey)) return invalid(res);
        const mapping = { id: randomUUID(), category, variantKey, variantLabel, priceIdr, shopeeUrl, isSimulated };
        mappings.push(mapping);
        return ok(res, mapping, 201);
      }
      if (id && method === "PATCH") {
        const mapping = mappings.find(item => item.id === id);
        if (!mapping) return notFound(res);
        const patch = await readJson(req);
        for (const key of ["variantLabel", "priceIdr", "shopeeUrl", "isSimulated"]) {
          if (Object.hasOwn(patch, key)) mapping[key] = patch[key];
        }
        return ok(res, mapping);
      }
    }
    return notFound(res);
  } catch {
    return invalid(res);
  }
});

server.listen(port, "127.0.0.1", () => {
  console.log(`Giftery mock API: http://localhost:${port}/api/v1 (CORS: ${origin})`);
});
