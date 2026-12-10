import { pgTable, text, serial, integer, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const generateQuestionSchema = z.object({
  grade: z.enum(["9", "10", "11", "12"]),
  subject: z.enum(["Matematik", "Fizik", "Kimya", "Biyoloji", "Tarih", "Felsefe", "İngilizce", "Coğrafya", "Türk Dili ve Edebiyatı"]),
  topic: z.string().min(1, "Konu gereklidir"),
  count: z.enum(["5", "10", "15"]),
  difficulty: z.enum(["easy", "medium", "hard"]).default("medium"),
});

export const questionItemSchema = z.object({
  number: z.number(),
  text: z.string(),
  options: z.array(z.string()).optional(),
  imageUrl: z.string().optional(),
  answer: z.string().optional(),
  solution: z.string().optional(),
});

export const questionResponseSchema = z.object({
  questions: z.array(questionItemSchema),
});

export type GenerateQuestionRequest = z.infer<typeof generateQuestionSchema>;
export type QuestionItem = z.infer<typeof questionItemSchema>;
export type QuestionResponse = z.infer<typeof questionResponseSchema>;
