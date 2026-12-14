import { access, mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import sharp from "sharp";
import {
  getMediaDir,
  getThumbDir,
  isAuthorizedRequest,
  parseSafeMediaFileName,
} from "@/lib/media";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MIME_BY_EXT: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
};

const inFlightThumbs = new Map<string, Promise<Buffer>>();

function pickThumbWidth(raw: string | null) {
  const n = Number(raw || "0");
  if (!Number.isFinite(n) || n <= 0) return 0;
  if (n <= 360) return 360;
  if (n <= 600) return 480;
  return 900;
}

async function readOriginalMedia(rawFileName: string, canonicalFileName: string) {
  const mediaDir = getMediaDir();
  try {
    return await readFile(path.join(mediaDir, rawFileName));
  } catch {
    return await readFile(path.join(mediaDir, canonicalFileName));
  }
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ file: string }> },
) {
  if (!isAuthorizedRequest(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { file } = await context.params;
  const parsed = parseSafeMediaFileName(file);
  if (!parsed) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const reqWidth = parsed.ext === "gif" ? 0 : pickThumbWidth(request.nextUrl.searchParams.get("w"));
  const accept = request.headers.get("accept") || "";
  const wantsWebp = accept.includes("image/webp");
  const thumbFormat: "webp" | "png" | "jpg" = wantsWebp ? "webp" : parsed.ext === "png" ? "png" : "jpg";
  const etag = `"media-${parsed.fileName}-${reqWidth ? `w${reqWidth}-${thumbFormat}` : "orig"}"`;

  const baseHeaders: Record<string, string> = {
    "Cache-Control": "private, max-age=31536000, immutable",
    ETag: etag,
    Vary: "Accept, Cookie, x-access-key",
  };

  if (request.headers.get("if-none-match") === etag) {
    return new NextResponse(null, { status: 304, headers: baseHeaders });
  }

  try {
    if (!reqWidth) {
      const orig = await readOriginalMedia(parsed.rawFileName, parsed.fileName);
      return new NextResponse(new Uint8Array(orig), {
        status: 200,
        headers: {
          ...baseHeaders,
          "Content-Type": MIME_BY_EXT[parsed.ext] || "application/octet-stream",
        },
      });
    }

    const thumbDir = getThumbDir();
    const thumbFileName = `${parsed.hash}_w${reqWidth}.${thumbFormat}`;
    const thumbPath = path.join(thumbDir, thumbFileName);

    let thumbBuf: Buffer | null = null;
    try {
      await access(thumbPath);
      thumbBuf = await readFile(thumbPath);
    } catch {
      thumbBuf = null;
    }

    if (!thumbBuf) {
      const key = thumbFileName;
      let promise = inFlightThumbs.get(key);
      if (!promise) {
        promise = (async () => {
          const orig = await readOriginalMedia(parsed.rawFileName, parsed.fileName);
          const pipeline = sharp(orig).rotate().resize(reqWidth, undefined, {
            fit: "inside",
            withoutEnlargement: true,
          });
          const out = thumbFormat === "webp"
            ? await pipeline.webp({ quality: 82 }).toBuffer()
            : thumbFormat === "png"
              ? await pipeline.png({ compressionLevel: 8 }).toBuffer()
              : await pipeline.jpeg({ quality: 82 }).toBuffer();

          await mkdir(thumbDir, { recursive: true });
          const tmp = `${thumbPath}.tmp-${process.pid}-${Math.random().toString(36).slice(2, 8)}`;
          await writeFile(tmp, out);
          await rename(tmp, thumbPath);
          return out;
        })().finally(() => {
          inFlightThumbs.delete(key);
        });
        inFlightThumbs.set(key, promise);
      }
      thumbBuf = await promise;
    }

    return new NextResponse(new Uint8Array(thumbBuf), {
      status: 200,
      headers: {
        ...baseHeaders,
        "Content-Type": MIME_BY_EXT[thumbFormat],
      },
    });
  } catch {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
}
