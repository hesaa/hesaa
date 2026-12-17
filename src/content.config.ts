import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const galleryItem = z.object({
  src: z.string(),
  alt: z.string(),
  caption: z.string().optional(),
});

const posts = defineCollection({
  loader: glob({ base: './src/content/posts', pattern: '**/*.md' }),
  schema: z.object({
    title: z.string(),
    date: z.string(),
    tags: z.array(z.string()).default([]),
    excerpt: z.string(),
    description: z.string().optional(),
    gallery: z.array(galleryItem).default([]),
  }),
});

const projects = defineCollection({
  loader: glob({ base: './src/content/projects', pattern: '**/*.md' }),
  schema: z.object({
    title: z.string(),
    date: z.string(),
    tags: z.array(z.string()).default([]),
    excerpt: z.string(),
    description: z.string().optional(),
    image: z.string().optional(),
    gallery: z.array(galleryItem).default([]),
    url: z.string().optional(),
    category: z.enum(['personal', 'work']).default('work'),
  }),
});

export const collections = { posts, projects };
