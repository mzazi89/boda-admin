"use client";

import * as React from "react";
import { Camera, CheckCircle2, FileText, Loader2, UploadCloud, X } from "lucide-react";

import { cn } from "@/lib/utils";
import { Label } from "@/components/ui/label";

interface UploadFieldProps {
  name: string;
  label: string;
  hint?: string;
  purpose?: string;
  accept?: string;
  required?: boolean;
  preview?: "image" | "file";
  error?: string;
}

export function UploadField({
  name,
  label,
  hint = "JPG, PNG or PDF · max 5 MB",
  purpose = "GENERAL",
  accept = "image/jpeg,image/png,image/webp,application/pdf",
  required,
  preview = "image",
  error,
}: UploadFieldProps) {
  const [url, setUrl] = React.useState<string>("");
  const [fileName, setFileName] = React.useState<string>("");
  const [uploading, setUploading] = React.useState(false);
  const [message, setMessage] = React.useState<string>("");
  const inputRef = React.useRef<HTMLInputElement>(null);

  async function handleChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    setMessage("");
    setUploading(true);

    try {
      const body = new FormData();
      body.append("file", file);
      body.append("purpose", purpose);

      const response = await fetch("/api/uploads", { method: "POST", body });
      const data = (await response.json()) as { url?: string; error?: string };

      if (!response.ok || !data.url) {
        throw new Error(data.error ?? "Upload failed");
      }

      setUrl(data.url);
      setFileName(file.name);
    } catch (uploadError) {
      setMessage(uploadError instanceof Error ? uploadError.message : "Upload failed");
      setUrl("");
      if (inputRef.current) inputRef.current.value = "";
    } finally {
      setUploading(false);
    }
  }

  const isImage = url && preview === "image";

  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <Label htmlFor={name}>
          {label}
          {required ? <span className="ml-0.5 text-red-500">*</span> : null}
        </Label>
        <span className="text-[11px] text-ink-400">{hint}</span>
      </div>

      <input type="hidden" name={name} value={url} />
      <input
        ref={inputRef}
        id={name}
        type="file"
        accept={accept}
        className="sr-only"
        onChange={handleChange}
      />

      {url ? (
        <div className="flex items-center gap-3 rounded-xl border border-volt-200 bg-volt-50/60 p-2.5">
          {isImage ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={url}
              alt={label}
              className="h-14 w-14 shrink-0 rounded-lg object-cover ring-1 ring-black/5"
            />
          ) : (
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-white text-ink-500 ring-1 ring-black/5">
              <FileText className="h-5 w-5" />
            </span>
          )}
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 text-[13px] font-semibold text-volt-900">
              <CheckCircle2 className="h-3.5 w-3.5" /> Uploaded
            </p>
            <p className="truncate text-[11.5px] text-ink-500">{fileName || "Document ready"}</p>
          </div>
          <button
            type="button"
            onClick={() => {
              setUrl("");
              setFileName("");
              if (inputRef.current) inputRef.current.value = "";
            }}
            className="rounded-lg p-1.5 text-ink-400 transition hover:bg-white hover:text-red-600"
            aria-label={`Remove ${label}`}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className={cn(
            "flex w-full items-center gap-3 rounded-xl border border-dashed border-ink-300 bg-ink-50/50 px-3.5 py-3 text-left transition hover:border-electric-400 hover:bg-electric-50/40",
            uploading && "opacity-70",
          )}
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white text-ink-500 ring-1 ring-ink-200">
            {uploading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : isImage === false && preview === "file" ? (
              <Camera className="h-4 w-4" />
            ) : (
              <UploadCloud className="h-4 w-4" />
            )}
          </span>
          <span className="min-w-0">
            <span className="block text-[13px] font-semibold text-ink-800">
              {uploading ? "Uploading…" : "Tap to upload"}
            </span>
            <span className="block truncate text-[11px] text-ink-400">
              Stored securely against your profile
            </span>
          </span>
        </button>
      )}

      {message ? <p className="text-[12px] font-medium text-red-600">{message}</p> : null}
      {error ? <p className="text-[12px] font-medium text-red-600">{error}</p> : null}
    </div>
  );
}
