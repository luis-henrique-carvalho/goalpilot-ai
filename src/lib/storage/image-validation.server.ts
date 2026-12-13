import "server-only";

export type AllowedImageMime = "image/png" | "image/jpeg" | "image/webp";

export type ImageValidationErrorCode =
  "UNSUPPORTED_MIME" | "EMPTY_FILE" | "FILE_TOO_LARGE" | "INVALID_SIGNATURE";

const MIME_TO_EXT: Record<AllowedImageMime, "png" | "jpg" | "webp"> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};

export const DEFAULT_ALLOWED_IMAGE_MIMES: readonly AllowedImageMime[] = [
  "image/png",
  "image/jpeg",
  "image/webp",
];

export interface ValidatedImageBuffer {
  bytes: Uint8Array;
  mimeType: AllowedImageMime;
  extension: "png" | "jpg" | "webp";
}

export interface ValidateImageBufferOptions {
  allowedMimes?: readonly AllowedImageMime[];
  maxBytes: number;
  maxBytesLabel: string;
}

/**
 * Typed validation error raised when an uploaded image fails MIME, size, or magic-byte checks.
 */
export class ImageValidationError extends Error {
  readonly code: ImageValidationErrorCode;

  constructor(code: ImageValidationErrorCode, message: string) {
    super(message);
    this.name = "ImageValidationError";
    this.code = code;
  }
}

function isAllowedMime(
  mimeType: string,
  allowedMimes: readonly AllowedImageMime[],
): mimeType is AllowedImageMime {
  return allowedMimes.includes(mimeType as AllowedImageMime);
}

function hasPngMagicBytes(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 4 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  );
}

function hasJpegMagicBytes(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  );
}

function hasWebpMagicBytes(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  );
}

function matchesMimeSignature(
  bytes: Uint8Array,
  mimeType: AllowedImageMime,
): boolean {
  switch (mimeType) {
    case "image/png":
      return hasPngMagicBytes(bytes);
    case "image/jpeg":
      return hasJpegMagicBytes(bytes);
    case "image/webp":
      return hasWebpMagicBytes(bytes);
  }
}

function stripDataUrlPrefix(base64Data: string): string {
  const commaIndex = base64Data.indexOf(",");
  if (base64Data.startsWith("data:") && commaIndex !== -1) {
    return base64Data.slice(commaIndex + 1);
  }
  return base64Data;
}

/**
 * Validates raw image bytes against MIME allowlist, byte limit, and magic-byte headers.
 */
export function validateImageBytes(
  bytes: Uint8Array,
  mimeType: string,
  options: ValidateImageBufferOptions,
): ValidatedImageBuffer {
  const allowedMimes = options.allowedMimes ?? DEFAULT_ALLOWED_IMAGE_MIMES;
  if (!isAllowedMime(mimeType, allowedMimes)) {
    throw new ImageValidationError(
      "UNSUPPORTED_MIME",
      "Unsupported image format. Upload PNG, JPEG, or WebP.",
    );
  }

  if (bytes.byteLength === 0) {
    throw new ImageValidationError(
      "EMPTY_FILE",
      "The uploaded image file is empty.",
    );
  }

  if (bytes.byteLength > options.maxBytes) {
    throw new ImageValidationError(
      "FILE_TOO_LARGE",
      `Image exceeds the maximum allowed size of ${options.maxBytesLabel}.`,
    );
  }

  if (!matchesMimeSignature(bytes, mimeType)) {
    throw new ImageValidationError(
      "INVALID_SIGNATURE",
      "File contents do not match the declared image format.",
    );
  }

  return {
    bytes,
    mimeType,
    extension: MIME_TO_EXT[mimeType],
  };
}

/**
 * Decodes and validates a base64 image payload against MIME allowlist, byte limit, and magic bytes.
 */
export function validateImageBuffer(
  base64Data: string,
  mimeType: string,
  options: ValidateImageBufferOptions,
): ValidatedImageBuffer {
  const normalizedBase64 = stripDataUrlPrefix(base64Data).trim();
  const bytes = new Uint8Array(Buffer.from(normalizedBase64, "base64"));
  return validateImageBytes(bytes, mimeType, options);
}
