import type { SchemaRequest } from 'firebase/ai'
import { app } from '../lib/firebase'
import { DEFAULT_AI_MODEL } from '../lib/ai'

/**
 * Gọi Gemini qua Firebase AI Logic (Gemini Developer API, chạy được trên gói Spark, không cần thẻ).
 * SDK `firebase/ai` chỉ tải khi người dùng bấm hỏi, để không làm nặng app.
 * Trả về JSON đã parse; người gọi phải lọc lại (`cleanPlan`, `cleanItems`).
 */
let appCheckReady: Promise<void> | null = null

/**
 * Firebase AI Logic từ chối yêu cầu không có mã App Check (401). Bật App Check bằng Google Cloud Fraud Defense (reCAPTCHA Enterprise, gói miễn phí 10.000 lượt/tháng, không cần bật thanh toán) ngay trước lần hỏi
 * đầu tiên, để reCAPTCHA chỉ tải khi dùng AI. Không có khoá (chạy thử, emulator) thì bỏ qua.
 */
function ensureAppCheck(): Promise<void> {
  const key = import.meta.env.VITE_RECAPTCHA_SITE_KEY
  if (!app || !key || import.meta.env.VITE_USE_EMULATORS === 'true') return Promise.resolve()
  const a = app
  appCheckReady ??= import('firebase/app-check').then(({ initializeAppCheck, ReCaptchaEnterpriseProvider }) => {
    initializeAppCheck(a, { provider: new ReCaptchaEnterpriseProvider(key), isTokenAutoRefreshEnabled: true })
  })
  return appCheckReady
}

export async function askJson(prompt: string, schema: object): Promise<unknown> {
  if (!app) throw new Error('no-app-id')
  await ensureAppCheck()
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
