import { z } from "zod";

export const AUTH_VALIDATION_KEYS = [
  "nameRequired",
  "nameMin",
  "emailRequired",
  "emailInvalid",
  "passwordRequired",
  "passwordMin",
  "passwordMax",
  "confirmPasswordRequired",
  "passwordsMismatch",
  "tokenRequired",
] as const;

export type AuthValidationKey = (typeof AUTH_VALIDATION_KEYS)[number];

export const AUTH_ERROR_KEYS = [
  "INVALID_EMAIL_OR_PASSWORD",
  "EMAIL_NOT_VERIFIED",
  "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL",
  "USER_ALREADY_EXISTS",
  "INVALID_TOKEN",
  "TOKEN_EXPIRED",
  "PASSWORD_TOO_SHORT",
  "PASSWORD_TOO_LONG",
  "PROVIDER_NOT_FOUND",
  "GENERIC_ERROR",
] as const;

export type AuthErrorKey = (typeof AUTH_ERROR_KEYS)[number];

export type AuthValidationTranslator = (key: AuthValidationKey) => string;

const KNOWN_AUTH_ERROR_KEYS: ReadonlySet<string> = new Set(AUTH_ERROR_KEYS);

const defaultTranslator: AuthValidationTranslator = (key) => key;

function buildEmailSchema(t: AuthValidationTranslator) {
  return z.string().trim().min(1, t("emailRequired")).email(t("emailInvalid"));
}

function buildNewPasswordSchema(t: AuthValidationTranslator) {
  return z
    .string()
    .min(1, t("passwordRequired"))
    .min(8, t("passwordMin"))
    .max(128, t("passwordMax"));
}

function buildConfirmPasswordSchema(t: AuthValidationTranslator) {
  return z.string().min(1, t("confirmPasswordRequired"));
}

/**
 * Builds the sign-in validation schema using the provided translation callback.
 */
export function createSignInSchema(
  t: AuthValidationTranslator = defaultTranslator,
) {
  return z.object({
    email: buildEmailSchema(t),
    password: z.string().min(1, t("passwordRequired")),
  });
}

/**
 * Builds the sign-up validation schema with password confirmation matching.
 */
export function createSignUpSchema(
  t: AuthValidationTranslator = defaultTranslator,
) {
  return z
    .object({
      name: z.string().trim().min(1, t("nameRequired")).min(2, t("nameMin")),
      email: buildEmailSchema(t),
      password: buildNewPasswordSchema(t),
      confirmPassword: buildConfirmPasswordSchema(t),
    })
    .refine((data) => data.password === data.confirmPassword, {
      message: t("passwordsMismatch"),
      path: ["confirmPassword"],
    });
}

/**
 * Builds the forgot-password request validation schema.
 */
export function createForgotPasswordSchema(
  t: AuthValidationTranslator = defaultTranslator,
) {
  return z.object({
    email: buildEmailSchema(t),
  });
}

/**
 * Builds the password-reset validation schema with password confirmation matching.
 */
export function createResetPasswordSchema(
  t: AuthValidationTranslator = defaultTranslator,
) {
  return z
    .object({
      password: buildNewPasswordSchema(t),
      confirmPassword: buildConfirmPasswordSchema(t),
    })
    .refine((data) => data.password === data.confirmPassword, {
      message: t("passwordsMismatch"),
      path: ["confirmPassword"],
    });
}

/**
 * Builds the resend-verification validation schema.
 */
export function createResendVerificationSchema(
  t: AuthValidationTranslator = defaultTranslator,
) {
  return z.object({
    email: buildEmailSchema(t),
  });
}

export const signInSchema = createSignInSchema();
export const signUpSchema = createSignUpSchema();
export const forgotPasswordSchema = createForgotPasswordSchema();
export const resetPasswordSchema = createResetPasswordSchema();
export const resendVerificationSchema = createResendVerificationSchema();

export type SignInInput = z.infer<typeof signInSchema>;
export type SignUpInput = z.infer<typeof signUpSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type ResendVerificationInput = z.infer<typeof resendVerificationSchema>;

/**
 * Maps a raw Better Auth error code onto a supported `Auth.errors.*` key.
 */
export function mapAuthErrorCode(code?: string | null): AuthErrorKey {
  if (!code) {
    return "GENERIC_ERROR";
  }

  const normalized = code.trim();
  if (KNOWN_AUTH_ERROR_KEYS.has(normalized)) {
    return normalized as AuthErrorKey;
  }

  return "GENERIC_ERROR";
}

/**
 * Normalizes an optional internal redirect path, rejecting external URLs and stripping any leading locale prefix.
 */
export function normalizeAuthCallbackPath(
  callbackUrl?: string | null,
  defaultPath = "/dashboard",
): string {
  if (!callbackUrl) {
    return defaultPath;
  }

  const trimmed = callbackUrl.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) {
    return defaultPath;
  }

  const withoutLocale = trimmed.replace(/^\/(en|pt-BR)(?=\/|$|\?)/, "");
  if (!withoutLocale || withoutLocale.startsWith("?")) {
    return defaultPath;
  }

  return withoutLocale;
}
