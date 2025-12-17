import { NextResponse } from "next/server";
import { DeleteObjectCommand } from "@aws-sdk/client-s3";
import { s3 } from "@/lib/s3";
import type { DeleteRequest, DeleteResponse } from "@/shared/media";

export async function POST(req: Request) {
  const body = (await req.json()) as DeleteRequest;
  if (!body?.key)
    return NextResponse.json({ error: "Bad request" }, { status: 400 });

  const bucket = process.env.S3_BUCKET!;
  const prefix = process.env.S3_PREFIX || "media";

  if (!body.key.startsWith(`${prefix}/`)) {
    return NextResponse.json({ error: "Forbidden key" }, { status: 403 });
  }

  await s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: body.key }));

  const res: DeleteResponse = { ok: true };
  return NextResponse.json(res);
}
