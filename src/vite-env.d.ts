/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_FIREBASE_API_KEY?: string
  readonly VITE_FIREBASE_AUTH_DOMAIN?: string
  readonly VITE_FIREBASE_PROJECT_ID?: string
  readonly VITE_FIREBASE_APP_ID?: string
  readonly VITE_USE_EMULATORS?: string
  /** Model Gemini cho trợ lý AI; bỏ trống thì dùng DEFAULT_AI_MODEL. */
  readonly VITE_AI_MODEL?: string
  /** Khoá trang (site key, công khai) Fraud Defense (reCAPTCHA Enterprise) cho App Check của trợ lý AI. */
  readonly VITE_RECAPTCHA_SITE_KEY?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
