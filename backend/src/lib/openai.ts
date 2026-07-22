import OpenAI from 'openai';
import { zodResponseFormat } from 'openai/helpers/zod';
import type { z } from 'zod';

export const openai = new OpenAI();

export const MODELS = {
  parse: 'gpt-4o-mini',
  plan: 'gpt-4o',
  replan: 'gpt-4o',
  grocery: 'gpt-4o-mini',
  transcribe: 'gpt-4o-transcribe',
  ask: 'gpt-4o-mini',
} as const;

export async function parseWithSchema<S extends z.ZodTypeAny>(
  model: string, system: string, user: string, schema: S, name: string,
): Promise<z.infer<S>> {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const completion = await openai.beta.chat.completions.parse({
        model,
        messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
        response_format: zodResponseFormat(schema, name),
      });
      const parsed = completion.choices[0].message.parsed;
      if (parsed) return parsed;
    } catch (e) {
      if (attempt === 1) throw e;
    }
  }
  throw new Error('AI response validation failed');
}
