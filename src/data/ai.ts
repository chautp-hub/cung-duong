import type { SchemaRequest } from 'firebase/ai'
import { app } from '../lib/firebase'
import { DEFAULT_AI_MODEL } from '../lib/ai'

/**
 * Gọi Gemini qua Firebase AI Logic (Gemini Developer API, chạy được trên gói Spark, không cần thẻ).
 * SDK `firebase/ai` chỉ tải khi người dùng bấm hỏi, để không làm nặng app.
 * Trả về JSON đã parse; người gọi phải lọc lại (`cleanPlan`, `cleanItems`).
 */
export async function askJson(prompt: string, schema: object): Promise<unknown> {
  if (!app) throw new Error('no-app-id')
  const { getAI, getGenerativeModel, GoogleAIBackend } = await import('firebase/ai')
  const ai = getAI(app, { backend: new GoogleAIBackend() })
  const model = getGenerativeModel(ai, {
    model: import.meta.env.VITE_AI_MODEL || DEFAULT_AI_MODEL,
    generationConfig: {
      responseMimeType: 'application/json',
      responseSchema: schema as SchemaRequest,
      temperature: 0.7,
    },
  })
  const res = await model.generateContent(prompt)
  return JSON.parse(res.response.text())
}
