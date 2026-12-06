import type { SchemaRequest } from 'firebase/ai'
import { app } from '../lib/firebase'
import { DEFAULT_AI_MODEL } from '../lib/ai'

/**
 * Gọi Gemini qua Firebase AI Logic (Gemini Developer API, chạy được trên gói Spark, không cần thẻ).
 * SDK `firebase/ai` chỉ tải khi người dùng bấm hỏi, để không làm nặng app.
 * Trả về JSON đã parse; người gọi phải lọc lại (`cleanPlan`, `cleanItems`).
 */
let appCheckReady: Promise<(() => Promise<unknown>) | null> | null = null

/**
 * Firebase AI Logic từ chối yêu cầu không có mã App Check (401). Bật App Check bằng Google Cloud Fraud Defense (reCAPTCHA Enterprise, gói miễn phí 10.000 lượt/tháng, không cần bật thanh toán) ngay trước lần hỏi
 * đầu tiên, để reCAPTCHA chỉ tải khi dùng AI. Không có khoá (chạy thử, emulator) thì bỏ qua.
 */
async function ensureAppCheck(): Promise<void> {
  const key = import.meta.env.VITE_RECAPTCHA_SITE_KEY
  if (!app || !key || import.meta.env.VITE_USE_EMULATORS === 'true') return
  const a = app
  appCheckReady ??= import('firebase/app-check').then(({ initializeAppCheck, getToken, ReCaptchaEnterpriseProvider }) => {
    const ac = initializeAppCheck(a, { provider: new ReCaptchaEnterpriseProvider(key), isTokenAutoRefreshEnabled: true })
    return () => getToken(ac)
  })
  const check = await appCheckReady
  // Lấy mã trước: nếu đổi mã thất bại (khoá sai dự án, thiếu tên miền, chưa đăng ký trong App Check) thì báo đúng lý do,
  // thay vì để AI Logic trả 401 chung chung.
  try {
    await check?.()
  } catch (e) {
    const err = e as { code?: string; message?: string }
    throw Object.assign(new Error(`App Check: ${err.message ?? err.code ?? 'lỗi'}`), { code: 'appcheck' })
  }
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
