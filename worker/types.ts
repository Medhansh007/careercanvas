export type Env = {
  DB: D1Database
  ASSETS: Fetcher
  OPENROUTER_API_KEY?: string
  OPENROUTER_MODEL?: string
  APP_ORIGIN?: string
}

export type SessionUser = {
  id: string
  email: string
  name: string
  createdAt: number
}

export type AppEnv = {
  Bindings: Env
  Variables: { user: SessionUser | null }
}
