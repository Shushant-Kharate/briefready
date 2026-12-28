import { z } from 'zod';

export const MAX_CHARS = 10000;
export const MAX_MESSAGES = 20;

export const RequestBody = z.object({
  messages: z
    .array(z.object({ id: z.string().regex(/^m\d{1,2}$/), text: z.string().min(1).max(MAX_CHARS), cuts: z.array(z.number().int().nonnegative()).max(60).optional() }))
    .min(1)
    .max(MAX_MESSAGES),
});

/** What the model must return. Anything else is rejected. */
export const ModelOutput = z.object({
  claims: z
    .array(
      z.object({
        sentenceId: z.string().max(12),
        excerpt: z.string().min(2).max(200),
        statement: z.string().min(2).max(120),
      }),
    )
    .max(30),
});

export const ClaimsReply = z.object({
  claims: z.array(
    z.object({
      category: z.literal('feature'),
      key: z.string().max(80),
      statement: z.string().max(120),
      sentenceId: z.string().max(12),
      excerpt: z.string().max(200),
      source: z.literal('ai'),
    }),
  ),
});
