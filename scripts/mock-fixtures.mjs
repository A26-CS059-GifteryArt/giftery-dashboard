import { crc32, deflateSync } from "node:zlib";

export const mappings = [
  { id: "map-uv", category: "CLICKER_2D_UV", variantKey: "clicker-uv-custom", variantLabel: "Fidget Clicker 2D UV Custom", priceIdr: 38000, shopeeUrl: "https://shopee.co.id/gifteryart", isSimulated: true },
  { id: "map-puzzle", category: "PUZZLE_KEYCAP", variantKey: "puzzle-keycap-custom", variantLabel: "Puzzle Keycap Custom", priceIdr: 49000, shopeeUrl: "https://shopee.co.id/gifteryart", isSimulated: false },
  { id: "map-3d", category: "CLICKER_3D", variantKey: "clicker-3d-custom", variantLabel: "Fidget Clicker 3D Custom", priceIdr: 42000, shopeeUrl: "https://shopee.co.id/gifteryart", isSimulated: true },
  { id: "map-keychain", category: "KEYCHAIN_UV", variantKey: "keychain-uv-custom", variantLabel: "Gantungan Kunci UV Custom", priceIdr: 29000, shopeeUrl: "https://shopee.co.id/gifteryart", isSimulated: true },
];

const rows = [
  ["A8K92M", "Logo Kucing", 0, "PENDING_REVIEW"],
  ["X7J4QH", "Puzzle Nama ADAM", 1, "VERIFIED_DIGITAL"],
  ["M3TR8Y", "Clicker Motif Ombak", 2, "NEEDS_CLARIFICATION"],
  ["CFN496", "Gantungan Festival Kopi", 3, "VERIFIED_PHYSICAL"],
  ["84VJNX", "Clicker Lilac", 2, "PRINTED"],
  ["JPT72E", "Puzzle Nama NAYA", 1, "PENDING_REVIEW"],
  ["DW987C", "Gantungan Daun Monstera", 3, "VERIFIED_DIGITAL"],
  ["K6HY3A", "Clicker Maskot Toko", 0, "PENDING_REVIEW"],
  ["VE37NX", "Puzzle Nama RAKA", 1, "VERIFIED_PHYSICAL"],
  ["N4C2S7", "Gantungan Awan", 3, "PENDING_REVIEW"],
];

export const designs = rows.map(([code, title, mappingIndex, reviewStatus], index) => {
  const mapping = mappings[mappingIndex];
  const designCode = "GFT-" + code;
  const uv = mappingIndex === 0 || mappingIndex === 3;
  const asset = (id, assetType, suffix, extra = {}) => ({
    id, assetType, fileName: designCode + suffix, ...extra,
    downloadPath: `/api/v1/admin/designs/${designCode}/assets/${id}/download`,
  });
  return {
    id: `design-${index + 1}`, designCode, category: mapping.category, status: "APPROVED_FINAL",
    reviewStatus, title, approvedAt: new Date(Date.UTC(2026, 11, 9 - index, 10, 15)).toISOString(),
    shopee: { variantLabel: mapping.variantLabel, priceIdr: mapping.priceIdr, url: mapping.shopeeUrl, isSimulated: mapping.isSimulated },
    filamentSummary: [{ extruderSlot: 1, hex: "#FFFFFF", name: "Putih" }],
    uvRegistration: uv ? { baseWidthMm: 45, baseHeightMm: 45, printAreaWidthMm: 38, printAreaHeightMm: 38, offsetXMm: 0, offsetYMm: 0, scale: 0.9, rotationDeg: 0, dpi: 300 } : null,
    components: [
      { sequenceOrder: 1, componentType: "BASE", baseColorHex: "#FFFFFF", extruderSlot: 1, metadata: { shape: "Persegi bulat", hangTab: true, holeDiameterMm: 4 } },
      uv ? { sequenceOrder: 2, componentType: "UV_LAYER", metadata: { colorCount: 6, dpi: 300 } }
        : { sequenceOrder: 2, componentType: mappingIndex === 1 ? "KEYCAP" : "CLICKER_TOP", baseColorHex: "#FFFFFF", extruderSlot: 1 },
    ],
    assets: [
      asset("ast-preview", "PREVIEW_PNG", "-preview.png", { widthPx: 449, heightPx: 449 }),
      asset("ast-base", "THREE_MF", "-base.3mf"),
      ...(uv ? [
        asset("ast-uv", "UV_IMAGE", "-uv-300dpi.png", { widthPx: 449, heightPx: 449, dpi: 300 }),
        asset("ast-overlay", "ALIGNMENT_OVERLAY", "-alignment-overlay.png"),
      ] : []),
    ],
    reviewLogs: [],
  };
});

function pngChunk(type, data) {
  const name = Buffer.from(type);
  const size = Buffer.alloc(4);
  const check = Buffer.alloc(4);
  size.writeUInt32BE(data.length);
  check.writeUInt32BE(crc32(Buffer.concat([name, data])));
  return Buffer.concat([size, name, data, check]);
}

export function artworkPng(overlay) {
  const size = 449;
  const stride = 1 + size * 3;
  const pixels = Buffer.alloc(stride * size);
  const inside = (x, y, rx, ry) => (x / rx) ** 2 + (y / ry) ** 2 < 1;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x - 224, dy = y - 224;
      let color = overlay && (Math.abs(dx) % 32 <= 1 || Math.abs(dy) % 32 <= 1) ? [215, 224, 242] : [242, 245, 252];
      if (overlay && Math.max(Math.abs(dx), Math.abs(dy)) <= 178) color = [215, 230, 254];
      if (inside(dx, dy - 14, 100, 88) || (dy > -107 && dy < 0 && Math.abs(Math.abs(dx) - 59) < (dy + 108) * 0.39)) color = [38, 92, 242];
      if (inside(Math.abs(dx) - 35, dy + 1, 8, 12) || inside(dx, dy - 22, 10, 6)) color = [255, 255, 255];
      if (overlay && ((Math.abs(dx) <= 1 || Math.abs(dy) <= 1) && Math.max(Math.abs(dx), Math.abs(dy)) < 189 ||
          (Math.abs(Math.max(Math.abs(dx), Math.abs(dy)) - 153) <= 2 && (x + y) % 19 < 13))) color = [76, 113, 172];
      pixels.set(color, y * stride + 1 + x * 3);
    }
  }
  const header = Buffer.from([0, 0, 0, 0, 0, 0, 0, 0, 8, 2, 0, 0, 0]);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk("IHDR", header), pngChunk("IDAT", deflateSync(pixels)), pngChunk("IEND", Buffer.alloc(0)),
  ]);
}
