import { describe, expect, it } from "vitest";
import { loadMessages } from "@/i18n/messages";
import {
  AUTH_ERROR_KEYS,
  AUTH_VALIDATION_KEYS,
  createForgotPasswordSchema,
  createResendVerificationSchema,
  createResetPasswordSchema,
  createSignInSchema,
  createSignUpSchema,
  forgotPasswordSchema,
  mapAuthErrorCode,
  normalizeAuthCallbackPath,
  resendVerificationSchema,
  resetPasswordSchema,
  signInSchema,
  signUpSchema,
} from "./auth.schemas";

const [enMessages, ptBrMessages] = await Promise.all([
  loadMessages("en"),
  loadMessages("pt-BR"),
]);

describe("auth.schemas", () => {
  it("matches Auth.validation and Auth.errors keys in en and pt-BR catalogs", () => {
    expect(Object.keys(enMessages.Auth.validation).sort()).toEqual(
      [...AUTH_VALIDATION_KEYS].sort(),
    );
    expect(Object.keys(ptBrMessages.Auth.validation).sort()).toEqual(
      [...AUTH_VALIDATION_KEYS].sort(),
    );
    expect(Object.keys(enMessages.Auth.errors).sort()).toEqual(
      [...AUTH_ERROR_KEYS].sort(),
    );
    expect(Object.keys(ptBrMessages.Auth.errors).sort()).toEqual(
      [...AUTH_ERROR_KEYS].sort(),
    );
  });

  describe("signInSchema", () => {
    it("accepts valid email and password", () => {
      const parsed = signInSchema.safeParse({
        email: "  ada@example.com ",
        password: "password123",
      });

      expect(parsed.success).toBe(true);
      if (parsed.success) {
        expect(parsed.data.email).toBe("ada@example.com");
      }
    });

    it("rejects empty email, invalid email, and empty password with validation keys", () => {
      const emptyResult = signInSchema.safeParse({ email: "", password: "" });
      expect(emptyResult.success).toBe(false);
      if (!emptyResult.success) {
        const messages = emptyResult.error.issues.map((i) => i.message);
        expect(messages).toContain("emailRequired");
        expect(messages).toContain("passwordRequired");
      }

      const invalidEmail = signInSchema.safeParse({
        email: "not-an-email",
        password: "password123",
      });
      expect(invalidEmail.success).toBe(false);
      if (!invalidEmail.success) {
        expect(invalidEmail.error.issues[0]?.message).toBe("emailInvalid");
      }
    });

    it("translates messages using custom translator", () => {
      const schema = createSignInSchema(
        (key) => enMessages.Auth.validation[key],
      );
      const result = schema.safeParse({ email: "bad", password: "" });

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues.map((i) => i.message)).toEqual([
          "Enter a valid email address.",
          "Password is required.",
        ]);
      }
    });
  });

  describe("signUpSchema", () => {
    it("accepts valid registration payload", () => {
      const parsed = signUpSchema.safeParse({
        name: "Ada Lovelace",
        email: "ada@example.com",
        password: "correct-horse-battery",
        confirmPassword: "correct-horse-battery",
      });

      expect(parsed.success).toBe(true);
    });

    it("enforces name length, password bounds, and confirmPassword match", () => {
      const shortFields = signUpSchema.safeParse({
        name: "A",
        email: "ada@example.com",
        password: "short",
        confirmPassword: "different",
      });

      expect(shortFields.success).toBe(false);
      if (!shortFields.success) {
        const messages = shortFields.error.issues.map((i) => i.message);
        expect(messages).toContain("nameMin");
        expect(messages).toContain("passwordMin");
        expect(messages).toContain("passwordsMismatch");

        const mismatchIssue = shortFields.error.issues.find(
          (i) => i.message === "passwordsMismatch",
        );
        expect(mismatchIssue?.path).toEqual(["confirmPassword"]);
      }

      const longPassword = "a".repeat(129);
      const tooLong = createSignUpSchema().safeParse({
        name: "Ada",
        email: "ada@example.com",
        password: longPassword,
        confirmPassword: longPassword,
      });

      expect(tooLong.success).toBe(false);
      if (!tooLong.success) {
        expect(tooLong.error.issues[0]?.message).toBe("passwordMax");
      }
    });
  });

  describe("forgotPasswordSchema and resendVerificationSchema", () => {
    it("validates email on forgotPasswordSchema", () => {
      expect(
        forgotPasswordSchema.safeParse({ email: "ada@example.com" }).success,
      ).toBe(true);

      const bad = createForgotPasswordSchema().safeParse({ email: "invalid" });
      expect(bad.success).toBe(false);
      if (!bad.success) {
        expect(bad.error.issues[0]?.message).toBe("emailInvalid");
      }
    });

    it("validates email on resendVerificationSchema", () => {
      expect(
        resendVerificationSchema.safeParse({ email: "ada@example.com" })
          .success,
      ).toBe(true);

      const empty = createResendVerificationSchema().safeParse({ email: "" });
      expect(empty.success).toBe(false);
      if (!empty.success) {
        expect(empty.error.issues[0]?.message).toBe("emailRequired");
      }
    });
  });

  describe("resetPasswordSchema", () => {
    it("accepts matching passwords within 8-128 characters", () => {
      expect(
        resetPasswordSchema.safeParse({
          password: "new-password-123",
          confirmPassword: "new-password-123",
        }).success,
      ).toBe(true);
    });

    it("rejects mismatched or too-short passwords", () => {
      const result = createResetPasswordSchema().safeParse({
        password: "123",
        confirmPassword: "456",
      });

      expect(result.success).toBe(false);
      if (!result.success) {
        const messages = result.error.issues.map((i) => i.message);
        expect(messages).toContain("passwordMin");
        expect(messages).toContain("passwordsMismatch");
      }
    });
  });

  describe("mapAuthErrorCode", () => {
    it("maps known Better Auth codes and falls back to GENERIC_ERROR", () => {
      for (const code of AUTH_ERROR_KEYS) {
        expect(mapAuthErrorCode(code)).toBe(code);
      }

      expect(mapAuthErrorCode(undefined)).toBe("GENERIC_ERROR");
      expect(mapAuthErrorCode(null)).toBe("GENERIC_ERROR");
      expect(mapAuthErrorCode("")).toBe("GENERIC_ERROR");
      expect(mapAuthErrorCode("SOME_UNKNOWN_ERROR")).toBe("GENERIC_ERROR");
    });
  });

  describe("normalizeAuthCallbackPath", () => {
    it("strips locale prefixes and rejects external or empty URLs", () => {
      expect(normalizeAuthCallbackPath(undefined)).toBe("/dashboard");
      expect(normalizeAuthCallbackPath("https://evil.com")).toBe("/dashboard");
      expect(normalizeAuthCallbackPath("//evil.com")).toBe("/dashboard");
      expect(normalizeAuthCallbackPath("/en")).toBe("/dashboard");
      expect(normalizeAuthCallbackPath("/pt-BR/dashboard?tab=1")).toBe(
        "/dashboard?tab=1",
      );
      expect(normalizeAuthCallbackPath("/dashboard")).toBe("/dashboard");
    });
  });
});
