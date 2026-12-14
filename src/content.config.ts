import { defineCollection } from 'astro:content'
import { z } from 'astro/zod'
import { glob } from 'astro/loaders'
import { validTimeOrder } from './lib/post-time'

const beijingTime = z.iso.datetime({ offset: true, precision: 0 }).endsWith('+08:00')

const posts = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/posts', generateId: ({ data, entry }) => String(data.id || entry.replace(/\.md$/, '')) }),
  schema: z.object({
    id: z.string().regex(/^[a-zA-Z0-9_.-]+$/),
    title: z.string().min(1),
    date: z.iso.date(),
    publishedAt: beijingTime.optional(),
    updatedAt: beijingTime.optional(),
    excerpt: z.string().default(''),
    category: z.string().default(''),
    tags: z.array(z.string()).default([]),
    draft: z.boolean().default(false),
    wordCount: z.number().optional(),
    headings: z.array(z.object({ id: z.string(), text: z.string(), level: z.number() })).default([]),
    imageOmitted: z.boolean().default(false),
    legacySlug: z.string().optional(),
    sourceUrl: z.string().optional(),
  }).refine(validTimeOrder, 'publishedAt 必须与 date 同日，updatedAt 必须晚于首发时间'),
})

export const collections = { posts }
