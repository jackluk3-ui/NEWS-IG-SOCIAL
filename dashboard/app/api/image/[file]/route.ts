import { readFile } from "node:fs/promises";
import { basename, isAbsolute, join, resolve } from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { sessionCookieName, verifySessionToken } from "@/lib/auth";

/**
 * Serve rendered cover PNGs from IMAGE_OUTPUT_DIR to the dashboard.
 * The backend writes images relative to the repo root; the dashboard runs
 * from ./dashboard, so a relative IMAGE_OUTPUT_DIR is resolved against "..".
 */
function imageDir(): string {
  const configured = process.env.IMAGE_OUTPUT_DIR || "./output/images";
  return isAbsolute(configured)
    ? configured
    : resolve(process.cwd(), "..", configured);
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ file: string }> },
) {
  if (!verifySessionToken(req.cookies.get(sessionCookieName())?.value)) {
    return new NextResponse("Unauthorized", { status: 401 });
  }

  const { file } = await params;
  // path-traversal guard: only a bare *.png filename is allowed
  const safe = basename(file);
  if (safe !== file || !/^[\w.-]+\.png$/.test(safe)) {
    return new NextResponse("Bad filename", { status: 400 });
  }

  try {
    const bytes = await readFile(join(imageDir(), safe));
    return new NextResponse(new Uint8Array(bytes), {
      headers: {
        "Content-Type": "image/png",
        "Cache-Control": "private, max-age=300",
      },
    });
  } catch {
    return new NextResponse("Not found", { status: 404 });
  }
}
