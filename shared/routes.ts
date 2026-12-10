import { z } from "zod";
import { generateQuestionSchema, questionResponseSchema } from "./schema";

export const youtubeVideoSchema = z.object({
  videoId: z.string(),
  title: z.string(),
  channelTitle: z.string(),
  thumbnail: z.string(),
});

export const youtubeSearchResponseSchema = z.object({
  videos: z.array(youtubeVideoSchema),
});

export const topicSearchSchema = z.object({
  grade: z.string(),
  subject: z.string(),
  topic: z.string(),
  searchType: z.enum(["channel", "general"]).default("channel"),
});

export const topicNotesSchema = z.object({
  grade: z.string(),
  subject: z.string(),
  topic: z.string(),
});

export const topicNotesResponseSchema = z.object({
  notes: z.string(),
});

export type YoutubeVideo = z.infer<typeof youtubeVideoSchema>;

export const api = {
  questions: {
    generate: {
      method: "POST" as const,
      path: "/api/questions/generate",
      input: generateQuestionSchema,
      responses: {
        200: questionResponseSchema,
        500: z.object({ message: z.string() }),
      },
    },
  },
  topic: {
    youtube: {
      method: "POST" as const,
      path: "/api/topic/youtube",
      input: topicSearchSchema,
      responses: {
        200: youtubeSearchResponseSchema,
        500: z.object({ message: z.string() }),
      },
    },
    notes: {
      method: "POST" as const,
      path: "/api/topic/notes",
      input: topicNotesSchema,
      responses: {
        200: topicNotesResponseSchema,
        500: z.object({ message: z.string() }),
      },
    },
  },
};

export function buildUrl(path: string, params?: Record<string, string | number>): string {
  let url = path;
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (url.includes(`:${key}`)) {
        url = url.replace(`:${key}`, String(value));
      }
    });
  }
  return url;
}
