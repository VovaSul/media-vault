import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { PutObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { s3 } from "@/lib/s3";
import { PresignRequest, PresignResponse } from "@/shared/media";

const MAX_SIZE = 50 * 1024 * 1024; // single PUT uploads; bigger files go multipart
const ALLOWED = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "video/mp4",
  "video/webm",
  "video/quicktime"
]);

export async function POST(req: Request) {
  const body = (await req.json()) as PresignRequest;

  if (!body?.filename || !body?.contentType || typeof body.size !== "number") {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }

  if (!ALLOWED.has(body.contentType)) {
    return NextResponse.json({ error: "Only images allowed" }, { status: 400 });
  }

  if (body.size <= 0 || body.size > MAX_SIZE) {
    return NextResponse.json({ error: "Max size is 50MB" }, { status: 400 });
  }

  const bucket = process.env.S3_BUCKET!;
  const prefix = process.env.S3_PREFIX || "media";

  const ext = body.filename.split(".").pop()?.toLowerCase() || "bin";
  const key = `${prefix}/${randomUUID()}.${ext}`;

  const uploadUrl = await getSignedUrl(
    s3,
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      ContentType: body.contentType
    }),
    { expiresIn: 60 * 5 }
  );

  const viewUrl = await getSignedUrl(
    s3,
    new GetObjectCommand({ Bucket: bucket, Key: key }),
    { expiresIn: 60 * 30 }
  );

  const res: PresignResponse = { key, uploadUrl, viewUrl };
  return NextResponse.json(res);
}
