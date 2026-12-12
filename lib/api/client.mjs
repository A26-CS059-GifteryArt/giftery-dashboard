// @ts-check

export class ApiError extends Error {
  /**
   * @param {string} code
   * @param {string} message
   * @param {number} [status]
   * @param {import("./types").ErrorDetail[]} [details]
   */
  constructor(code, message, status, details) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

/** @param {string | undefined} [baseUrl] */
export function createApiClient(baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL) {
  const base = baseUrl?.trim().replace(/\/+$/, "");
  /**
   * @param {string} path
   * @param {{ body?: object; token?: string; signal?: AbortSignal; method?: "PATCH"; accept?: string }} [options]
   */
  async function send(path, { body, token, signal, method, accept = "application/json" } = {}) {
    if (!base) throw new ApiError("API_UNCONFIGURED", "Alamat API belum dikonfigurasi.");
    let url;
    try {
      url = new URL(base);
      if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.search || url.hash) throw new Error();
      url = new URL(path, `${url.href.replace(/\/+$/, "")}/`);
    } catch {
      throw new ApiError("API_INVALID_URL", "Alamat API tidak valid.");
    }
    const headers = new Headers({ Accept: accept });
    const multipart = body instanceof FormData;
    if (body && !multipart) headers.set("Content-Type", "application/json");
    if (token) headers.set("Authorization", `Bearer ${token}`);
    try {
      return await fetch(url, {
        method: method ?? (body ? "POST" : "GET"), headers, credentials: "omit", redirect: "error",
        body: multipart ? body : body ? JSON.stringify(body) : undefined, signal,
      });
    } catch (error) {
      if (signal?.aborted) throw error;
      throw new ApiError("API_UNREACHABLE", "API tidak dapat diakses.");
    }
  }
  /**
   * @template T
   * @param {Response} response
   * @param {AbortSignal} [signal]
   * @returns {Promise<T>}
   */
  async function readEnvelope(response, signal) {
    /** @type {import("./types").ApiEnvelope<T> | null} */
    const envelope = await response.json().catch(error => {
      if (signal?.aborted) throw error;
      return null;
    });
    if (envelope?.success === false && typeof envelope.error?.code === "string" && typeof envelope.error.message === "string") {
      throw new ApiError(envelope.error.code, envelope.error.message, response.status, envelope.error.details);
    }
    if (!response.ok || envelope?.success !== true || envelope.data == null) {
      throw new ApiError("API_INVALID_RESPONSE", "Respons API tidak valid.", response.status);
    }
    return envelope.data;
  }
  /**
   * @template T
   * @param {string} path
   * @param {Parameters<typeof send>[1]} [options]
   * @returns {Promise<T>}
   */
  async function request(path, options) {
    return readEnvelope(await send(path, options), options?.signal);
  }
  /** @param {string} token */
  function requireToken(token) {
    if (!token.trim()) throw new ApiError("UNAUTHORIZED", "Token admin diperlukan.");
    return token;
  }
  return {
    configured: Boolean(base),
    /**
     * @param {File} file
     * @param {boolean} removeWhiteBg
     * @param {AbortSignal} [signal]
     * @returns {Promise<import("./types").ArtworkUpload>}
     */
    async uploadArtwork(file, removeWhiteBg, signal) {
      const body = new FormData();
      body.set("file", file);
      body.set("removeWhiteBg", String(removeWhiteBg));
      /** @type {import("./types").ArtworkUpload} */
      const artwork = await request("uploads/artwork", { body, signal });
      if (typeof artwork.uploadToken !== "string" || !artwork.uploadToken ||
          !Number.isInteger(artwork.detectedColorCount) || artwork.detectedColorCount < 1 ||
          !Number.isFinite(artwork.widthPx) || artwork.widthPx <= 0 ||
          !Number.isFinite(artwork.heightPx) || artwork.heightPx <= 0 ||
          !Array.isArray(artwork.dominantColors) || typeof artwork.eligibleFor3D !== "boolean" ||
          !["CLICKER_3D", "CLICKER_2D_UV"].includes(artwork.recommendedCategory)) {
        throw new ApiError("API_INVALID_RESPONSE", "Hasil analisis gambar tidak valid.");
      }
      return artwork;
    },
    /** @param {AbortSignal} [signal] @returns {Promise<import("./types").CatalogOptions>} */
    async catalogOptions(signal) {
      /** @type {import("./types").CatalogOptions} */
      const options = await request("catalog/options", { signal });
      const puzzle = options.keycapRules, clicker = options.clickerRules;
      if (!Array.isArray(options.filamentColors) ||
          !options.filamentColors.every(color => typeof color?.name === "string" && typeof color.hex === "string") ||
          !Number.isInteger(puzzle?.maxLength) || !Array.isArray(puzzle.supportedFonts) ||
          !Array.isArray(puzzle.casingStyles) || !Array.isArray(puzzle.sizes) ||
          !Array.isArray(clicker?.baseShapes) || !Number.isFinite(clicker.maxUploadBytes) ||
          !Number.isFinite(clicker.hangTabDiameterMm?.min) || !Number.isFinite(clicker.hangTabDiameterMm.max) ||
          !Number.isFinite(clicker.hangTabDiameterMm.default)) {
        throw new ApiError("API_INVALID_RESPONSE", "Opsi katalog tidak valid.");
      }
      return options;
    },
    /**
     * @param {import("./types").Category} category
     * @param {AbortSignal} [signal]
     * @returns {Promise<import("./types").ShopeeMapping[]>}
     */
    async shopeeMappings(category, signal) {
      const query = new URLSearchParams({ category });
      /** @type {import("./types").ShopeeMapping[]} */
      const mappings = await request(`catalog/shopee-mappings?${query}`, { signal });
      if (!Array.isArray(mappings) || !mappings.every(mapping =>
        typeof mapping?.id === "string" && typeof mapping.variantKey === "string" &&
        typeof mapping.variantLabel === "string" && Number.isFinite(mapping.priceIdr) &&
        typeof mapping.shopeeUrl === "string" && typeof mapping.isSimulated === "boolean")) {
        throw new ApiError("API_INVALID_RESPONSE", "Pemetaan Shopee tidak valid.");
      }
      return mappings.filter(mapping => mapping.category === category);
    },
    /**
     * @param {import("./types").AdminCredentials} body
     * @param {AbortSignal} [signal]
     * @returns {Promise<import("./types").AdminSession>}
     */
    adminLogin(body, signal) { return request("admin/auth/login", { body, signal }); },
    /**
     * @param {string} token
     * @param {AbortSignal} [signal]
     * @returns {Promise<import("./types").AdminUser>}
     */
    async adminMe(token, signal) {
      return request("admin/auth/me", { token: requireToken(token), signal });
    },
    /**
     * @param {string} token
     * @param {import("./types").AdminDesignFilters} [filters]
     * @param {AbortSignal} [signal]
     * @returns {Promise<import("./types").AdminDesignPage>}
     */
    async adminDesigns(token, filters = {}, signal) {
      const query = new URLSearchParams();
      for (const [key, value] of Object.entries(filters)) {
        if (value !== undefined && value !== "") query.set(key, String(value));
      }
      return request(query.size ? `admin/designs?${query}` : "admin/designs", { token: requireToken(token), signal });
    },
    /**
     * @param {string} token
     * @param {string} code
     * @param {AbortSignal} [signal]
     * @returns {Promise<import("./types").AdminDesign>}
     */
    async adminDesign(token, code, signal) {
      return request(`admin/designs/${encodeURIComponent(code)}`, { token: requireToken(token), signal });
    },
    /**
     * @param {string} token
     * @param {string} code
     * @param {string} assetId
     * @param {AbortSignal} [signal]
     * @returns {Promise<import("./types").AssetDownload>}
     */
    async adminAssetDownload(token, code, assetId, signal) {
      const response = await send(`admin/designs/${encodeURIComponent(code)}/assets/${encodeURIComponent(assetId)}/download`,
        { token: requireToken(token), signal, accept: "*/*" });
      if (response.ok && !response.headers.get("Content-Type")?.includes("application/json")) {
        return { blob: await response.blob() };
      }
      /** @type {{ url: string }} */
      const data = await readEnvelope(response, signal);
      try {
        const url = new URL(data.url);
        if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) throw new Error();
        return { url: url.href };
      } catch {
        throw new ApiError("API_INVALID_RESPONSE", "Tautan unduhan tidak valid.", response.status);
      }
    },
    /**
     * @param {string} token
     * @param {string} code
     * @param {import("./types").ReviewUpdate} body
     * @param {AbortSignal} [signal]
     * @returns {Promise<unknown>}
     */
    async adminReview(token, code, body, signal) {
      return request(`admin/designs/${encodeURIComponent(code)}/review`, { token: requireToken(token), body, method: "PATCH", signal });
    },
    /**
     * @param {string} token
     * @param {AbortSignal} [signal]
     * @returns {Promise<import("./types").ShopeeMapping[]>}
     */
    async adminShopeeMappings(token, signal) {
      return request("admin/shopee-mappings", { token: requireToken(token), signal });
    },
    /**
     * @param {string} token
     * @param {import("./types").ShopeeMappingCreate} body
     * @param {AbortSignal} [signal]
     * @returns {Promise<unknown>}
     */
    async adminCreateShopeeMapping(token, body, signal) {
      return request("admin/shopee-mappings", { token: requireToken(token), body, signal });
    },
    /**
     * @param {string} token
     * @param {string} id
     * @param {import("./types").ShopeeMappingUpdate} body
     * @param {AbortSignal} [signal]
     * @returns {Promise<unknown>}
     */
    async adminUpdateShopeeMapping(token, id, body, signal) {
      return request(`admin/shopee-mappings/${encodeURIComponent(id)}`, { token: requireToken(token), body, method: "PATCH", signal });
    },
  };
}
