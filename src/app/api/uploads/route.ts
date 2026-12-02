import { NextResponse } from "next/server";

import { apiSession, clientContext } from "@/lib/auth/session";
import { rateLimit } from "@/lib/rate-limit";
import { saveUpload, UploadError } from "@/lib/uploads";

export const runtime = "nodejs";

/** Purposes an unauthenticated rider applicant may upload (registration flow). */
const PUBLIC_PURPOSES = new Set([
  "RIDER_PROFILE_PHOTO",
  "RIDER_NATIONAL_ID",
  "RIDER_LICENCE",
  "RIDER_MOTORBIKE_PHOTO",
  "RIDER_GOOD_CONDUCT",
]);

export async function POST(request: Request) {
  const session = await apiSession();
  const context = await clientContext();

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const purpose = String(formData.get("purpose") ?? "GENERAL");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No file received" }, { status: 400 });
    }

    if (!session) {
      // Rider applications happen before an account exists. Only verification
      // documents may be uploaded anonymously and the per-IP budget is tight.
      if (!PUBLIC_PURPOSES.has(purpose)) {
        return NextResponse.json({ error: "Sign in to upload files" }, { status: 401 });
      }
      const guard = rateLimit(`upload-anon:${context.ip}`, 12, 60 * 60_000);
      if (!guard.ok) {
        return NextResponse.json(
          { error: "Too many uploads from this network. Try again later." },
          { status: 429 },
        );
      }
    } else {
      const guard = rateLimit(`upload:${session.user.id}`, 30, 10 * 60_000);
      if (!guard.ok) {
        return NextResponse.json({ error: "Too many uploads. Try again shortly." }, { status: 429 });
      }
    }

    const result = await saveUpload(file, {
      ownerId: session?.user.id ?? null,
      purpose,
    });
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof UploadError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("[upload] failed", error);
    return NextResponse.json({ error: "Upload failed. Please try again." }, { status: 500 });
  }
}
