import { NextResponse } from "next/server";
import { CompleteMultipartUploadCommand } from "@aws-sdk/client-s3";
import { s3 } from "@/lib/s3";
import type {
  MultipartCompleteRequest,
  MultipartCompleteResponse
} from "@/shared/media";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = (await req.json()) as MultipartCompleteRequest;
  if (
    !body?.key ||
    !body?.uploadId ||
    !Array.isArray(body.parts) ||
    body.parts.length === 0
  ) {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }

  const bucket = process.env.S3_BUCKET!;
  const prefix = process.env.S3_PREFIX || "media";

  if (!body.key.startsWith(`${prefix}/`)) {
    return NextResponse.json({ error: "Forbidden key" }, { status: 403 });
  }

  await s3.send(
    new CompleteMultipartUploadCommand({
      Bucket: bucket,
      Key: body.key,
      UploadId: body.uploadId,
      MultipartUpload: {
        Parts: body.parts.map((p) => ({
          ETag: p.etag,
          PartNumber: p.partNumber
        }))
      }
    })
  );

  const res: MultipartCompleteResponse = { ok: true };
  return NextResponse.json(res);
}
