export type ErrorDetail = { field: string; message: string };
export type ApiEnvelope<T> =
  | { success: true; data: T }
  | { success: false; error: { code: string; message: string; details?: ErrorDetail[] } };

export type Category = "PUZZLE_KEYCAP" | "CLICKER_3D" | "CLICKER_2D_UV" | "KEYCHAIN_UV";
export type PuzzleSpec = {
  category: "PUZZLE_KEYCAP";
  text: string;
  fontName: string;
  size: string;
  baseColorHex: string;
  letters: { character: string; textColorHex: string; bodyColorHex: string; casingStyle: "Smooth" | "Bubbly" }[];
};
export type ArtworkUpload = {
  uploadToken: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  widthPx: number;
  heightPx: number;
  detectedColorCount: number;
  dominantColors: string[];
  eligibleFor3D: boolean;
  recommendedCategory: "CLICKER_3D" | "CLICKER_2D_UV";
  warningMessage?: string;
};
export type FilamentColor = { code: string; name: string; hex: string };
export type CatalogOptions = {
  filamentColors: FilamentColor[];
  keycapRules: { maxLength: number; supportedFonts: string[]; casingStyles: string[]; sizes: string[] };
  clickerRules: {
    maxFilamentColors3D: number;
    baseShapes: string[];
    hangTabDiameterMm: { min: number; max: number; default: number };
    maxUploadBytes: number;
  };
  uvRules: { minDpi: number; maxUploadBytes: number };
};
export type ShopeeMapping = {
  id: string;
  category: Category;
  variantKey: string;
  variantLabel: string;
  priceIdr: number;
  shopeeUrl: string;
  isSimulated: boolean;
};
export type AdminCredentials = { email: string; password: string };
export type AdminUser = { id: string; name: string; email: string; role: "ADMIN" | "OPERATOR" };
export type AdminSession = { token: string; user: AdminUser };

export type ReviewStatus = "PENDING_REVIEW" | "VERIFIED_DIGITAL" | "VERIFIED_PHYSICAL" | "NEEDS_CLARIFICATION" | "PRINTED";
export type PhysicalTestStatus = "NOT_TESTED" | "PASSED" | "FAILED";
export type AdminDesignSummary = {
  id: string;
  designCode: string;
  category: Category;
  status: "APPROVED_FINAL";
  reviewStatus: ReviewStatus;
  title: string;
  approvedAt: string;
};
export type AdminDesignFilters = { search?: string; category?: Category; reviewStatus?: ReviewStatus; page?: number; limit?: number };
export type AdminDesignPage = { items: AdminDesignSummary[]; total: number; page: number; limit: number };
export type ReviewUpdate = {
  reviewStatus: ReviewStatus;
  digitalCheckPassed: boolean;
  physicalTestStatus: PhysicalTestStatus;
  notes?: string;
};
export type OperatorReviewLog = Omit<ReviewUpdate, "reviewStatus" | "notes"> & {
  id: string;
  fromStatus: ReviewStatus;
  toStatus: ReviewStatus;
  notes: string | null;
  createdAt: string;
};
export type DesignAsset = {
  id: string;
  assetType: "THREE_MF" | "STL" | "UV_IMAGE" | "ALIGNMENT_OVERLAY" | "PREVIEW_PNG" | "RAW_UPLOAD";
  fileName: string;
  sizeBytes?: number;
  widthPx?: number;
  heightPx?: number;
  dpi?: number;
  downloadPath: string;
};
export type AssetDownload = { url: string } | { blob: Blob };
export type AdminDesign = AdminDesignSummary & {
  shopee: { variantLabel: string; priceIdr: number; url: string; isSimulated: boolean };
  filamentSummary: { extruderSlot: number | null; hex: string; name: string }[];
  uvRegistration?: {
    baseWidthMm: number; baseHeightMm: number; printAreaWidthMm: number; printAreaHeightMm: number;
    offsetXMm: number; offsetYMm: number; scale: number; rotationDeg: number; dpi: number;
  } | null;
  components: {
    sequenceOrder: number;
    componentType: "KEYCAP" | "BASE" | "CLICKER_TOP" | "UV_LAYER" | "HANG_TAB";
    baseColorHex?: string | null;
    extruderSlot?: number | null;
    metadata?: Record<string, unknown> | null;
  }[];
  assets: DesignAsset[];
  reviewLogs: OperatorReviewLog[];
};
export type ShopeeMappingCreate = Omit<ShopeeMapping, "id">;
export type ShopeeMappingUpdate = Partial<Pick<ShopeeMapping, "variantLabel" | "priceIdr" | "shopeeUrl" | "isSimulated">>;
