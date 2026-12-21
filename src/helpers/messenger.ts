import {
  REQUEST_TIMEOUT,
  TELEGRAM_BOT_TOKEN,
  TELEGRAM_CHAT_ID,
} from "../constants.js"

export async function requestMessenger<T>(
  method: string,
  params?: Record<string, unknown>
) {
  const response = await fetch(
    `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/${method}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: TELEGRAM_CHAT_ID,
        ...params,
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT),
    }
  )

  return response.json() as Promise<{
    ok: boolean
    description?: string
    result?: T
  }>
}
