import { z } from 'zod';

export const SUPPORTED_LANGUAGES = ['javascript','typescript','python','java','cpp','c','go','rust','html','css','sql'];
export const SEVERITIES = ['critical','high','medium','low','info'];
export const FINDING_STATUSES = ['open','accepted','dismissed','resolved'];
export const MAX_CODE_CHARS = 60000;
export const MAX_PROJECT_FILES = 20;
export const MAX_FILE_NAME_CHARS = 180;

// Strip path separators and control characters from uploaded file names.
export function sanitizeFileName(name, fallback = 'source') {
  return String(name || fallback).replace(/[\\/\r\n\0]/g, '_').slice(0, MAX_FILE_NAME_CHARS);
}

const fileName = z.string().max(MAX_FILE_NAME_CHARS).optional().default('pasted-code').transform(v => sanitizeFileName(v, 'pasted-code'));
const code = z.string().trim().min(1, 'Please paste or upload some source code.').max(MAX_CODE_CHARS, 'Code is too large. Please keep each review under 60,000 characters.');
const language = z.enum(SUPPORTED_LANGUAGES, { error: 'Unsupported language. Choose one of the listed languages.' }).default('javascript');

export const createReviewSchema = z.object({
  code,
  language: z.preprocess(v => String(v || 'javascript').toLowerCase(), language),
  fileName,
  projectId: z.uuid().optional().nullable()
});

export const projectFileSchema = z.object({
  fileName: z.string().trim().min(1).max(MAX_FILE_NAME_CHARS).transform(v => sanitizeFileName(v, 'source')),
  language: z.preprocess(v => String(v || '').toLowerCase(), z.enum(SUPPORTED_LANGUAGES, { error: 'One or more files use an unsupported language.' })),
  code
});

export const createProjectReviewSchema = z.object({
  files: z.array(projectFileSchema).min(2, 'Upload between 2 and 20 source files for a project review.').max(MAX_PROJECT_FILES, 'Upload between 2 and 20 source files for a project review.')
    .refine(files => files.reduce((sum, f) => sum + f.code.length, 0) <= MAX_CODE_CHARS, {
      message: 'Combined project source must be 60,000 characters or less.'
    }),
  projectId: z.uuid().optional().nullable()
});

export const listReviewsQuerySchema = z.object({
  q: z.string().max(200).optional(),
  language: z.string().max(40).optional(),
  scoreBand: z.enum(['high','medium','low']).optional(),
  projectId: z.uuid().optional(),
  cursor: z.string().max(200).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  format: z.enum(['json','csv','md']).optional()
});

export const updateFindingSchema = z.object({
  status: z.enum(FINDING_STATUSES),
  note: z.string().max(1000).optional().nullable()
});

export const bulkUpdateFindingsSchema = z.object({
  findingIds: z.array(z.uuid()).min(1).max(200),
  status: z.enum(FINDING_STATUSES),
  note: z.string().max(1000).optional().nullable()
});

export const createProjectSchema = z.object({
  projectName: z.string().trim().min(1).max(120).default('Untitled review'),
  description: z.string().max(1000).optional().nullable(),
  defaultLanguage: z.enum(SUPPORTED_LANGUAGES).optional().nullable(),
  files: z.array(projectFileSchema).max(MAX_PROJECT_FILES).optional()
});

export const updateProjectSchema = z.object({
  projectName: z.string().trim().min(1).max(120).optional(),
  description: z.string().max(1000).optional().nullable(),
  defaultLanguage: z.enum(SUPPORTED_LANGUAGES).optional().nullable()
});

export const upsertProjectFilesSchema = z.object({
  files: z.array(projectFileSchema).max(MAX_PROJECT_FILES)
});

export const updateTagsSchema = z.object({
  tags: z.array(z.string().trim().min(1).max(40)).max(10)
});

export const commentSchema = z.object({
  body: z.string().trim().min(1).max(4000)
});
