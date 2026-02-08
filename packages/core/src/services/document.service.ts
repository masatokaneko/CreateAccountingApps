import { createHash } from 'node:crypto';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { getEnv } from '../config/env.js';
import { documentRepo } from '../repositories/document.repo.js';
import { ApiError } from '../api/errors.js';

function createS3Client() {
  const env = getEnv();
  return new S3Client({
    region: 'us-east-1',
    endpoint: env.MINIO_ENDPOINT,
    credentials: {
      accessKeyId: env.MINIO_ACCESS_KEY,
      secretAccessKey: env.MINIO_SECRET_KEY,
    },
    forcePathStyle: true,
  });
}

const s3Client = createS3Client();

export type UploadFile = {
  arrayBuffer: () => Promise<ArrayBuffer>;
  name: string;
  size: number;
  type: string;
};

export const documentService = {
  async upload(file: UploadFile, metadata?: Record<string, unknown>) {
    const env = getEnv();
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const hash = createHash('sha256').update(buffer).digest('hex');
    const key = `${Date.now()}-${crypto.randomUUID()}-${file.name}`;

    await s3Client.send(new PutObjectCommand({
      Bucket: env.MINIO_BUCKET,
      Key: key,
      Body: buffer,
      ContentType: file.type,
    }));

    const fileUrl = `${env.MINIO_ENDPOINT.replace(/\/$/, '')}/${env.MINIO_BUCKET}/${key}`;

    const doc = await documentRepo.create({
      fileUrl,
      fileType: file.type || null,
      fileHash: hash,
      fileSize: file.size,
      rawText: null,
      source: 'upload',
      status: 'pending',
      metadata: metadata ?? {},
    });

    return doc;
  },

  async getDocument(id: string) {
    const doc = await documentRepo.findById(id);
    if (!doc) throw new ApiError('NOT_FOUND', 'Document not found');
    return doc;
  },

  async listDocuments(filters: Parameters<typeof documentRepo.findAll>[0]) {
    return documentRepo.findAll(filters);
  },

  async updateDocument(id: string, data: { status?: string; metadata?: Record<string, unknown> }) {
    const existing = await documentRepo.findById(id);
    if (!existing) throw new ApiError('NOT_FOUND', 'Document not found');
    const updated = await documentRepo.update(id, data);
    if (!updated) throw new ApiError('NOT_FOUND', 'Document not found');
    return updated;
  },

  async deleteDocument(id: string) {
    const existing = await documentRepo.findById(id);
    if (!existing) throw new ApiError('NOT_FOUND', 'Document not found');
    const deleted = await documentRepo.delete(id);
    if (!deleted) throw new ApiError('NOT_FOUND', 'Document not found');
    return deleted;
  },
};
