import OpenAI from "openai";
import { z } from "zod";
import { zodTextFormat } from "openai/helpers/zod";

export const runtime = "nodejs";

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

const FlashcardSchema = z.object({
  hangul: z.string(),
  english: z.string(),
  sentence_ko: z.string(), // required
  sentence_en: z.string(), // required
});

const ResponseSchema = z.object({
  items: z.array(FlashcardSchema).length(10),
});

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      topic?: string;
      count?: number;
      seen?: string[];
    };

    const topic = body.topic?.trim();
    const seen = body.seen ?? [];
    const count = Math.min(body.count ?? 10, 10);

    if (!topic) {
      return Response.json({ error: "Topic required" }, { status: 400 });
    }

    const prompt = `
Generate ${count} Korean flashcards for the topic "${topic}".

Already used words (DO NOT repeat):
${seen.length ? seen.join(", ") : "(none)"}

Rules:
- Return EXACTLY ${count} items
- Each item must include:
  - hangul (single word or short phrase)
  - english (concise meaning)
  - sentence_ko (natural Korean sentence that CONTAINS the hangul word verbatim)
  - sentence_en (English translation)
- No romanization
- No duplicates
- Keep sentences short and everyday
`;

    const response = await openai.responses.parse({
      model: process.env.OPENAI_MODEL || "gpt-4o-mini",
      input: [
        { role: "system", content: "You generate Korean study flashcards." },
        { role: "user", content: prompt },
      ],
      text: {
        format: zodTextFormat(ResponseSchema, "flashcards"),
      },
    });

    if (!response.output_parsed) {
      return Response.json({ error: "Parse failed" }, { status: 502 });
    }

    return Response.json(response.output_parsed, { status: 200 });
  } catch (err: any) {
    return Response.json({ error: err.message }, { status: 500 });
  }
}
