import { createServer } from "node:http";
import { pathToFileURL } from "node:url";

export const options = {
  filamentColors: [{ code: "BIRU", name: "Biru Royal", hex: "#2458E9" }],
  keycapRules: { maxLength: 6, supportedFonts: ["Mono", "Sans"], casingStyles: ["Smooth"], sizes: ["Kecil", "Sedang"] },
  clickerRules: { maxFilamentColors3D: 4, baseShapes: ["Outline", "Disk"], hangTabDiameterMm: { min: 4, max: 7, default: 5 }, maxUploadBytes: 5242880 },
  uvRules: { minDpi: 300, maxUploadBytes: 5242880 },
};
export const mappings = [
  { id: "keycap-4", category: "PUZZLE_KEYCAP", variantKey: "KEYCAP_4", variantLabel: "Puzzle Keycap Custom - 4 Huruf", priceIdr: 52000, shopeeUrl: "https://shopee.co.id/gifteryart", isSimulated: true },
  { id: "clicker", category: "CLICKER_3D", variantKey: "CLICKER_STANDARD", variantLabel: "Fidget Clicker 3D Custom", priceIdr: 39000, shopeeUrl: "https://shopee.co.id/gifteryart", isSimulated: true },
];
export const admin = { id: "usr_1", name: "Operator Produksi", email: "operator@example.test", role: "OPERATOR" };
export const unauthorized = { code: "UNAUTHORIZED", message: "Token tidak valid.", details: [{ field: "token", message: "Masuk kembali." }] };
export const artwork = {
  uploadToken: "tmp_art_fixture", fileName: "motif.png", mimeType: "image/png", sizeBytes: 3,
  widthPx: 600, heightPx: 400, detectedColorCount: 5,
  dominantColors: ["#112233", "#445566", "#778899", "#aabbcc", "#ddeeff"],
  eligibleFor3D: false, recommendedCategory: "CLICKER_2D_UV",
};

export function catalogServer() {
  return createServer(async (request, response) => {
    const url = new URL(request.url, "http://localhost");
    const send = (status, envelope) => {
      response.writeHead(status, { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" });
      response.end(JSON.stringify(envelope));
    };
    const success = data => send(200, { success: true, data });
    if (request.method === "GET" && url.pathname === "/api/v1/catalog/options" && !request.headers.authorization) return success(options);
    if (request.method === "POST" && url.pathname === "/api/v1/uploads/artwork" && request.headers["content-type"]?.startsWith("multipart/form-data;") && !request.headers.authorization) {
      const chunks = [];
      for await (const chunk of request) chunks.push(chunk);
      const form = await new Response(Buffer.concat(chunks), { headers: { "Content-Type": request.headers["content-type"] } }).formData();
      const file = form.get("file");
      if (file?.name === "motif.png" && file.type === "image/png" && await file.text() === "png" && form.get("removeWhiteBg") === "false") return success(artwork);
      return send(400, { success: false, error: { code: "INVALID_FILE", message: "Gambar tidak valid." } });
    }
    if (request.method === "GET" && url.pathname === "/api/v1/catalog/shopee-mappings" && !request.headers.authorization) {
      return success(mappings.filter(mapping => mapping.category === url.searchParams.get("category")));
    }
    if (request.method === "POST" && url.pathname === "/api/v1/admin/auth/login" && request.headers["content-type"] === "application/json" && !request.headers.authorization) {
      const chunks = [];
      for await (const chunk of request) chunks.push(chunk);
      if (Buffer.concat(chunks).toString() === JSON.stringify({ email: admin.email, password: "fixture-password" })) {
        return success({ token: "fixture-token", user: admin });
      }
    }
    if (request.method === "GET" && url.pathname === "/api/v1/admin/auth/me" && request.headers.authorization === "Bearer fixture-token") return success(admin);
    send(401, { success: false, error: unauthorized });
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  catalogServer().listen(4000, "127.0.0.1", () => console.log("Catalog fixture: http://127.0.0.1:4000/api/v1"));
}
