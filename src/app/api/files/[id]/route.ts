import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";

import { db } from "@/lib/db";
import { uploads } from "@/lib/db/schema";
import { getSession } from "@/lib/auth/session";
import { isAdminRole } from "@/lib/permissions";

export const runtime = "nodejs";

const PUBLICISH_PURPOSES = new Set(["RIDER_PROFILE_PHOTO", "PLATFORM_LOGO"]);

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!/^[0-9a-fA-F-]{36}$/.test(id)) {
    return NextResponse.json({ error: "Invalid file id" }, { status: 400 });
  }

  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Sign in to view this file" }, { status: 401 });
  }

  const [file] = await db
    .select({
      ownerId: uploads.ownerId,
      purpose: uploads.purpose,
      mimeType: uploads.mimeType,
      fileName: uploads.fileName,
      data: uploads.data,
    })
    .from(uploads)
    .where(eq(uploads.id, id))
    .limit(1);

  if (!file) return NextResponse.json({ error: "File not found" }, { status: 404 });

  const isOwner = file.ownerId === session.user.id;
  const isStaff = isAdminRole(session.user.role);
  const isPublicish = PUBLICISH_PURPOSES.has(file.purpose);

  if (!isOwner && !isStaff && !isPublicish) {
    return NextResponse.json({ error: "Not authorised to view this file" }, { status: 403 });
  }

  return new NextResponse(new Uint8Array(file.data), {
    headers: {
      "Content-Type": file.mimeType,
      "Content-Disposition": `inline; filename="${file.fileName.replace(/"/g, "")}"`,
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
