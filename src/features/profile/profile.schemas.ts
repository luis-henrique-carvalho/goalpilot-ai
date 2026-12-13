import { z } from "zod";

export const AVATAR_MAX_BYTES = 2 * 1024 * 1024;
export const AVATAR_MAX_BYTES_LABEL = "2 MB";
export const AVATAR_ALLOWED_MIMES = [
  "image/png",
  "image/jpeg",
  "image/webp",
] as const;
export interface ActiveSessionDTO {
  id: string;
  token: string;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
  expiresAt: string;
  isCurrent: boolean;
}

export interface ConnectedAccountDTO {
  id: string;
  providerId: string;
  accountId: string;
  createdAt: string;
  scopes: string[];
}

export interface ProfileSecurityData {
  sessions: ActiveSessionDTO[];
  accounts: ConnectedAccountDTO[];
  googleOAuthEnabled: boolean;
}

export interface ProfileValidationMessages {
  nameRequired: string;
  invalidImageUrl: string;
  currentPasswordRequired: string;
  passwordMin: string;
  passwordsMismatch: string;
}

function isValidAvatarReference(value: string): boolean {
  if (value.startsWith("/api/storage/avatar/")) {
    return true;
  }
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Builds the localized Zod schema for updating profile name and optional avatar URL.
 */
export function createProfileDetailsSchema(
  messages: Pick<ProfileValidationMessages, "nameRequired" | "invalidImageUrl">,
) {
  return z.object({
    name: z.string().trim().min(2, messages.nameRequired),
    image: z
      .string()
      .trim()
      .refine(
        (value) => value.length === 0 || isValidAvatarReference(value),
        messages.invalidImageUrl,
      ),
  });
}

export const presignedUploadSchema = z.object({
  folder: z.string().trim().min(1).max(64),
  fileName: z.string().trim().min(1).max(128),
  contentType: z.string().trim().min(1).max(128),
  expiresInSeconds: z.number().int().min(30).max(3600).optional(),
});

export type PresignedUploadActionInput = z.infer<typeof presignedUploadSchema>;

export type ProfileDetailsInput = z.infer<
  ReturnType<typeof createProfileDetailsSchema>
>;

/**
 * Builds the localized Zod schema for changing the user's password via Better Auth.
 */
export function createChangePasswordSchema(
  messages: Pick<
    ProfileValidationMessages,
    "currentPasswordRequired" | "passwordMin" | "passwordsMismatch"
  >,
) {
  return z
    .object({
      currentPassword: z.string().min(1, messages.currentPasswordRequired),
      newPassword: z.string().min(8, messages.passwordMin),
      confirmPassword: z.string().min(8, messages.passwordMin),
      revokeOtherSessions: z.boolean(),
    })
    .refine((data) => data.newPassword === data.confirmPassword, {
      message: messages.passwordsMismatch,
      path: ["confirmPassword"],
    });
}

export type ChangePasswordInput = z.infer<
  ReturnType<typeof createChangePasswordSchema>
>;

/**
 * Maps Better Auth profile/password/security error codes to localized `Profile.errors` keys.
 */
export function mapProfileErrorCode(
  code: string | undefined,
):
  | "INVALID_PASSWORD"
  | "CREDENTIAL_ACCOUNT_NOT_FOUND"
  | "FAILED_TO_UNLINK_LAST_ACCOUNT"
  | "SESSION_EXPIRED"
  | "GENERIC" {
  if (code === "INVALID_PASSWORD") {
    return "INVALID_PASSWORD";
  }
  if (code === "CREDENTIAL_ACCOUNT_NOT_FOUND") {
    return "CREDENTIAL_ACCOUNT_NOT_FOUND";
  }
  if (
    code === "FAILED_TO_UNLINK_LAST_ACCOUNT" ||
    code === "LAST_ACCOUNT_CANNOT_BE_UNLINKED"
  ) {
    return "FAILED_TO_UNLINK_LAST_ACCOUNT";
  }
  if (code === "SESSION_EXPIRED") {
    return "SESSION_EXPIRED";
  }
  return "GENERIC";
}

/**
 * Summarizes a raw User-Agent string into a concise browser and OS label.
 */
export function formatUserAgent(userAgent: string | null): string | null {
  if (!userAgent || !userAgent.trim()) {
    return null;
  }

  let browser = "Browser";
  if (userAgent.includes("Edg/")) {
    browser = "Edge";
  } else if (userAgent.includes("Chrome/") && !userAgent.includes("Chromium")) {
    browser = "Chrome";
  } else if (userAgent.includes("Firefox/")) {
    browser = "Firefox";
  } else if (userAgent.includes("Safari/") && !userAgent.includes("Chrome/")) {
    browser = "Safari";
  } else if (userAgent.includes("curl/")) {
    browser = "curl";
  }

  let os = "";
  if (userAgent.includes("Windows")) {
    os = "Windows";
  } else if (
    userAgent.includes("Mac OS X") ||
    userAgent.includes("Macintosh")
  ) {
    os = "macOS";
  } else if (userAgent.includes("Android")) {
    os = "Android";
  } else if (userAgent.includes("iPhone") || userAgent.includes("iPad")) {
    os = "iOS";
  } else if (userAgent.includes("Linux")) {
    os = "Linux";
  }

  return os ? `${browser} · ${os}` : browser;
}
