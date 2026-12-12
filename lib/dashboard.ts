import type { Category, DesignAsset, PhysicalTestStatus, ReviewStatus } from "@/lib/api/types";

export const categories = {
  PUZZLE_KEYCAP: "Puzzle Keycap",
  CLICKER_3D: "Clicker 3D",
  CLICKER_2D_UV: "Clicker 2D UV",
  KEYCHAIN_UV: "Gantungan Kunci UV",
} satisfies Record<Category, string>;

export const reviewStatuses = {
  PENDING_REVIEW: "Menunggu review",
  VERIFIED_DIGITAL: "Terverifikasi digital",
  VERIFIED_PHYSICAL: "Terverifikasi fisik",
  NEEDS_CLARIFICATION: "Perlu klarifikasi",
  PRINTED: "Sudah dicetak",
} satisfies Record<ReviewStatus, string>;

export const physicalStatuses = {
  NOT_TESTED: "Belum diuji",
  PASSED: "Lulus",
  FAILED: "Tidak lulus",
} satisfies Record<PhysicalTestStatus, string>;

export function productionFileLabel(asset: Pick<DesignAsset, "assetType" | "dpi">) {
  switch (asset.assetType) {
    case "THREE_MF": return "Model 3MF";
    case "STL": return "Model STL";
    case "UV_IMAGE": return `Gambar UV PNG${asset.dpi ? ` · ${asset.dpi} DPI` : ""}`;
    default: return null;
  }
}

export const rupiah = (amount: number) => new Intl.NumberFormat("id-ID", {
  style: "currency", currency: "IDR", maximumFractionDigits: 0,
}).format(amount);

export const formatDate = (value: string) => new Intl.DateTimeFormat("id-ID", {
  dateStyle: "medium", timeZone: "Asia/Jakarta",
}).format(new Date(value));
