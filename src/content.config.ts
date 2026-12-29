import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const tone = z.enum(['brown', 'sand', 'taupe', 'espresso', 'pale']);

const projects = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/projects' }),
  schema: z.object({
    title: z.string(),
    order: z.number(),
    /** Main projects get a page of their own. The rest link straight to the repo. */
    main: z.boolean(),
    dates: z.string(),
    repo: z.url(),
    demo: z.object({ href: z.url(), label: z.string(), note: z.string() }).optional(),
    /** One plain sentence anyone in HR can follow. */
    line: z.string(),
    status: z.string(),
    credit: z.string().optional(),
    tone: tone.optional(),
    sim: z.enum(['raft', 'relay', 'streams', 'seats', 'checks', 'limits']).optional(),
    simTitle: z.string().optional(),
    tools: z.string(),
  }),
});

const timeline = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/timeline' }),
  schema: z.object({
    title: z.string(),
    organisation: z.string(),
    dates: z.string(),
    /** Newest first. Higher numbers sit nearer the top. */
    order: z.number(),
    kind: z.enum(['study', 'work', 'project', 'award']),
    current: z.boolean().default(false),
    project: z.string().optional(),
  }),
});

// Only people Dhruv has confirmed. Never write or reword a quote.
const references = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/references' }),
  schema: z.object({
    name: z.string(),
    role: z.string(),
    order: z.number(),
  }),
});

export const collections = { projects, timeline, references };
