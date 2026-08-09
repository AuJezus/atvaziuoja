import { NextResponse } from "next/server";

/**
 * Photo uploads are stored inline as compressed data URLs on the wizard draft
 * (and later on the request row). This endpoint is kept only so old clients
 * get a clear error instead of a 404.
 */
export async function POST() {
  return NextResponse.json(
    {
      error: "uploadsInline",
      message: "Images are saved on the wizard draft, not via Blob storage.",
    },
    { status: 410 },
  );
}
