import { NextResponse } from "next/server";
import { UploadPartCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { s3 } from "@/lib/s3";
import type { MultipartPartRequest, MultipartPartResponse } from "@/shared/media";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = (await req.json()) as MultipartPartRequest;
  if (
    !body?.key ||
    !body?.uploadId ||
    typeof body.partNumber !== "number" ||
    body.partNumber <= 0
  ) {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }

  const bucket = process.env.S3_BUCKET!;
  const prefix = process.env.S3_PREFIX || "media";

  if (!body.key.startsWith(`${prefix}/`)) {
    return NextResponse.json({ error: "Forbidden key" }, { status: 403 });
  }

  const uploadUrl = await getSignedUrl(
    s3,
    new UploadPartCommand({
      Bucket: bucket,
      Key: body.key,
      PartNumber: body.partNumber,
      UploadId: body.uploadId
    }),
    { expiresIn: 60 * 30 }
  );

  const res: MultipartPartResponse = { uploadUrl };
  return NextResponse.json(res);
}
