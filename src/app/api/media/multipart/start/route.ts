import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import {
  CreateMultipartUploadCommand,
  GetObjectCommand
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { s3 } from "@/lib/s3";
import type {
  MultipartStartRequest,
  MultipartStartResponse
} from "@/shared/media";

const ALLOWED = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "video/mp4",
  "video/webm",
  "video/quicktime"
]);
const MAX_SIZE = 5 * 1024 * 1024 * 1024; // 5GB

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = (await req.json()) as MultipartStartRequest;

  if (!body?.filename || !body?.contentType || typeof body.size !== "number") {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }

  if (!ALLOWED.has(body.contentType)) {
    return NextResponse.json({ error: "Only images allowed" }, { status: 400 });
  }

  if (body.size <= 0 || body.size > MAX_SIZE) {
    return NextResponse.json(
      { error: "Max size is 5GB for multipart" },
      { status: 400 }
    );
  }

  const bucket = process.env.S3_BUCKET!;
  const prefix = process.env.S3_PREFIX || "media";

  const ext = body.filename.split(".").pop()?.toLowerCase() || "bin";
  const key = `${prefix}/${randomUUID()}.${ext}`;

  const create = await s3.send(
    new CreateMultipartUploadCommand({
      Bucket: bucket,
      Key: key,
      ContentType: body.contentType
    })
  );

  if (!create.UploadId) {
    return NextResponse.json(
      { error: "Failed to start multipart upload" },
      { status: 500 }
    );
  }

  const viewUrl = await getSignedUrl(
    s3,
    new GetObjectCommand({ Bucket: bucket, Key: key }),
    { expiresIn: 60 * 30 }
  );

  const res: MultipartStartResponse = {
    key,
    uploadId: create.UploadId,
    viewUrl
  };
  return NextResponse.json(res);
}
