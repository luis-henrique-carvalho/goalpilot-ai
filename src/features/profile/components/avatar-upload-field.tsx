"use client";

import { type ChangeEvent, useRef } from "react";
import { UploadIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { FieldDescription } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return "U";
  }
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

interface AvatarUploadFieldProps {
  name: string;
  imageUrl: string | undefined;
  isUploading: boolean;
  onFileChange: (event: ChangeEvent<HTMLInputElement>) => void;
}

/**
 * Avatar preview and file picker control for uploading PNG, JPEG, or WebP profile images.
 */
export function AvatarUploadField({
  name,
  imageUrl,
  isUploading,
  onFileChange,
}: AvatarUploadFieldProps) {
  const t = useTranslations("Profile.details");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  return (
    <div className="flex flex-wrap items-center gap-4">
      <Avatar className="size-14 rounded-xl">
        <AvatarImage
          src={imageUrl?.trim() ? imageUrl.trim() : undefined}
          alt={name}
        />
        <AvatarFallback className="rounded-xl bg-primary/15 text-base font-semibold text-primary">
          {getInitials(name)}
        </AvatarFallback>
      </Avatar>
      <div className="relative flex min-w-0 flex-col gap-1.5">
        <Input
          ref={fileInputRef}
          id="profile-avatar-file"
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="sr-only h-px! w-px!"
          aria-label={t("avatarUploadLabel")}
          onChange={onFileChange}
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="w-fit"
          disabled={isUploading}
          onClick={() => fileInputRef.current?.click()}
        >
          {isUploading ? (
            <Spinner data-icon="inline-start" />
          ) : (
            <UploadIcon data-icon="inline-start" aria-hidden="true" />
          )}
          <span>
            {isUploading ? t("avatarUploadingButton") : t("avatarUploadButton")}
          </span>
        </Button>
        <FieldDescription>{t("avatarUploadHint")}</FieldDescription>
      </div>
    </div>
  );
}
