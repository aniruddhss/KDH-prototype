import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import fs from "fs/promises";
import path from "path";

const isS3Configured = Boolean(
  process.env.S3_ENDPOINT &&
    process.env.S3_BUCKET &&
    process.env.S3_ACCESS_KEY_ID &&
    process.env.S3_SECRET_ACCESS_KEY
);

function getS3Client(): S3Client {
  return new S3Client({
    region: process.env.S3_REGION || "auto",
    endpoint: process.env.S3_ENDPOINT,
    credentials: {
      accessKeyId: process.env.S3_ACCESS_KEY_ID!,
      secretAccessKey: process.env.S3_SECRET_ACCESS_KEY!,
    },
  });
}

const LOCAL_STORAGE_ROOT = path.join(process.cwd(), "storage", "uploads");

export function buildObjectKey(
  tenderCode: string,
  folder: string,
  fileName: string
): string {
  const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
  const stamp = Date.now();
  return `KDH PROJECT/Tenders/${tenderCode}/${folder}/${stamp}-${safeName}`;
}

export async function uploadObject(
  objectKey: string,
  body: Buffer,
  contentType: string
): Promise<void> {
  if (isS3Configured) {
    const client = getS3Client();
    await client.send(
      new PutObjectCommand({
        Bucket: process.env.S3_BUCKET!,
        Key: objectKey,
        Body: body,
        ContentType: contentType,
      })
    );
    return;
  }

  // Local fallback for development when S3/R2 is not configured
  const fullPath = path.join(LOCAL_STORAGE_ROOT, objectKey);
  await fs.mkdir(path.dirname(fullPath), { recursive: true });
  await fs.writeFile(fullPath, body);
}

export async function getDownloadUrlOrBuffer(objectKey: string): Promise<
  | { type: "url"; url: string }
  | { type: "buffer"; buffer: Buffer }
> {
  if (isS3Configured) {
    const client = getS3Client();
    const url = await getSignedUrl(
      client,
      new GetObjectCommand({
        Bucket: process.env.S3_BUCKET!,
        Key: objectKey,
      }),
      { expiresIn: 300 }
    );
    return { type: "url", url };
  }

  const fullPath = path.join(LOCAL_STORAGE_ROOT, objectKey);
  const buffer = await fs.readFile(fullPath);
  return { type: "buffer", buffer };
}

export const ALLOWED_UPLOAD_MIME_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-excel",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/plain",
  "text/csv",
]);

export const MAX_UPLOAD_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB
