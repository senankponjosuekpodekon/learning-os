import { S3Client, PutObjectCommand, GetObjectCommand, ListObjectsV2Command, DeleteObjectsCommand } from "@aws-sdk/client-s3"

const endpoint = process.env.S3_ENDPOINT || process.env.R2_ENDPOINT
const bucket = process.env.S3_BUCKET_NAME || process.env.R2_BUCKET_NAME
const accessKeyId = process.env.S3_ACCESS_KEY_ID || process.env.R2_ACCESS_KEY_ID
const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY || process.env.R2_SECRET_ACCESS_KEY
const region = process.env.S3_REGION || "auto"
const publicUrlBase = process.env.S3_PUBLIC_URL || process.env.R2_PUBLIC_URL

export const s3 = endpoint && bucket && accessKeyId && secretAccessKey
  ? new S3Client({
      endpoint,
      region,
      credentials: { accessKeyId, secretAccessKey },
      forcePathStyle: true,
    })
  : null

export async function uploadFileToS3(key: string, buffer: Buffer, contentType: string): Promise<string> {
  if (!s3) throw new Error("S3/R2 n’est pas configuré.")
  if (!bucket) throw new Error("Bucket S3/R2 manquant.")

  // PAS d'ACL public-read : les uploads (CV, pièces d'identité) sont privés.
  // L'accès se fait via GET /api/uploads/file/:ownerId/:filename (authentifié).
  await s3.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: buffer,
      ContentType: contentType,
    })
  )

  return key
}

export async function downloadFileFromS3(key: string): Promise<{ buffer: Buffer; contentType: string } | null> {
  if (!s3 || !bucket) return null
  try {
    const res = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: key }))
    const body = res.Body
    if (!body) return null
    const buffer = Buffer.from(await body.transformToByteArray())
    return { buffer, contentType: res.ContentType ?? "application/octet-stream" }
  } catch {
    return null
  }
}

/** Supprime tous les objets sous un préfixe (ex. `uploads/<userId>/`). Retourne le nombre d'objets supprimés. */
export async function deletePrefixFromS3(prefix: string): Promise<number> {
  if (!s3 || !bucket) return 0
  let deleted = 0
  let continuationToken: string | undefined
  do {
    const page = await s3.send(new ListObjectsV2Command({ Bucket: bucket, Prefix: prefix, ContinuationToken: continuationToken }))
    const keys = (page.Contents ?? []).flatMap((o) => (o.Key ? [{ Key: o.Key }] : []))
    if (keys.length > 0) {
      await s3.send(new DeleteObjectsCommand({ Bucket: bucket, Delete: { Objects: keys } }))
      deleted += keys.length
    }
    continuationToken = page.IsTruncated ? page.NextContinuationToken : undefined
  } while (continuationToken)
  return deleted
}
