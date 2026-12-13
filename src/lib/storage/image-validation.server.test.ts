import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  ImageValidationError,
  validateImageBuffer,
  validateImageBytes,
} from "./image-validation.server";

const VALID_PNG_BYTES = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
]);
const VALID_JPEG_BYTES = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
const VALID_WEBP_BYTES = new Uint8Array([
  0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
]);

describe("image-validation.server", () => {
  it("accepts valid PNG, JPEG, and WebP bytes", () => {
    const png = validateImageBytes(VALID_PNG_BYTES, "image/png", {
      maxBytes: 1024,
      maxBytesLabel: "1 KB",
    });
    expect(png.extension).toBe("png");
    expect(png.mimeType).toBe("image/png");

    const jpeg = validateImageBytes(VALID_JPEG_BYTES, "image/jpeg", {
      maxBytes: 1024,
      maxBytesLabel: "1 KB",
    });
    expect(jpeg.extension).toBe("jpg");

    const webp = validateImageBytes(VALID_WEBP_BYTES, "image/webp", {
      maxBytes: 1024,
      maxBytesLabel: "1 KB",
    });
    expect(webp.extension).toBe("webp");
  });

  it("accepts base64 data URLs via validateImageBuffer", () => {
    const base64 = `data:image/png;base64,${Buffer.from(VALID_PNG_BYTES).toString("base64")}`;
    const result = validateImageBuffer(base64, "image/png", {
      maxBytes: 1024,
      maxBytesLabel: "1 KB",
    });
    expect(result.bytes).toEqual(VALID_PNG_BYTES);
    expect(result.extension).toBe("png");
  });

  it("rejects unsupported MIME types", () => {
    expect(() =>
      validateImageBytes(VALID_PNG_BYTES, "image/svg+xml", {
        maxBytes: 1024,
        maxBytesLabel: "1 KB",
      }),
    ).toThrowError(ImageValidationError);

    try {
      validateImageBytes(VALID_PNG_BYTES, "image/gif", {
        maxBytes: 1024,
        maxBytesLabel: "1 KB",
      });
    } catch (error) {
      expect((error as ImageValidationError).code).toBe("UNSUPPORTED_MIME");
    }
  });

  it("rejects empty payloads", () => {
    try {
      validateImageBytes(new Uint8Array(), "image/png", {
        maxBytes: 1024,
        maxBytesLabel: "1 KB",
      });
      expect.unreachable("Should have thrown EMPTY_FILE");
    } catch (error) {
      expect(error).toBeInstanceOf(ImageValidationError);
      expect((error as ImageValidationError).code).toBe("EMPTY_FILE");
    }
  });

  it("rejects oversized buffers", () => {
    const oversized = new Uint8Array(2048);
    oversized.set(VALID_PNG_BYTES, 0);

    try {
      validateImageBytes(oversized, "image/png", {
        maxBytes: 1024,
        maxBytesLabel: "1 KB",
      });
      expect.unreachable("Should have thrown FILE_TOO_LARGE");
    } catch (error) {
      expect(error).toBeInstanceOf(ImageValidationError);
      expect((error as ImageValidationError).code).toBe("FILE_TOO_LARGE");
    }
  });

  it("rejects spoofed MIME headers when magic bytes do not match", () => {
    try {
      validateImageBytes(VALID_PNG_BYTES, "image/jpeg", {
        maxBytes: 1024,
        maxBytesLabel: "1 KB",
      });
      expect.unreachable("Should have thrown INVALID_SIGNATURE");
    } catch (error) {
      expect(error).toBeInstanceOf(ImageValidationError);
      expect((error as ImageValidationError).code).toBe("INVALID_SIGNATURE");
    }
  });
});
