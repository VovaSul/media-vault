export const dynamic = "force-dynamic";
export const revalidate = 0;

import { NextResponse } from "next/server";
import { ListObjectsV2Command, GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { s3 } from "@/lib/s3";
import type { ListResponse, MediaItem } from "@/shared/media";

function guessContentType(key: string) {
  const ext = key.split(".").pop()?.toLowerCase() || "";
  if (["jpg", "jpeg"].includes(ext)) return "image/jpeg";
  if (["png"].includes(ext)) return "image/png";
  if (["webp"].includes(ext)) return "image/webp";
  if (["gif"].includes(ext)) return "image/gif";
  if (["avif"].includes(ext)) return "image/avif";
  if (["mp4"].includes(ext)) return "video/mp4";
  if (["webm"].includes(ext)) return "video/webm";
  if (["mov", "qt"].includes(ext)) return "video/quicktime";
  return undefined;
}

export async function GET() {
  const bucket = process.env.S3_BUCKET!;
  const prefix = process.env.S3_PREFIX || "media";

  const out = await s3.send(
    new ListObjectsV2Command({
      Bucket: bucket,
      Prefix: `${prefix}/`,
      MaxKeys: 200
    })
  );

  const contents = (out.Contents || []).filter((x) => {
    const key = x.Key || "";
    return /\.(jpe?g|png|webp|gif|avif|mp4|webm|mov|qt)$/i.test(
      key.split("/").pop() || ""
    );
  });
  const items: MediaItem[] = await Promise.all(
    contents
      .filter((x) => x.Key)
      .map(async (x) => {
        const key = x.Key!;
        const url = await getSignedUrl(
          s3,
          new GetObjectCommand({ Bucket: bucket, Key: key }),
          { expiresIn: 60 * 30 }
        );

        return {
          key,
          size: x.Size ?? 0,
          lastModified: x.LastModified?.toISOString(),
          url,
          contentType: guessContentType(key)
        };
      })
  );

  items.sort((a, b) =>
    (b.lastModified || "").localeCompare(a.lastModified || "")
  );

  const res: ListResponse = { items };
  return NextResponse.json(res, {
    headers: { "Cache-Control": "no-store, no-cache, must-revalidate" }
  });
}
