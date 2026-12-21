import {
  CHAT_TITLE_OFF_ICON,
  CHAT_TITLE_ON_ICON,
  CHECK_DURATION,
  CHECK_INTERVAL,
  IP,
  OFFLINE_CONFIRM_TIMEOUT,
  ONLINE_CONFIRM_TIMEOUT,
  PORT,
  POWER_OFF_ICON,
  POWER_ON_ICON,
  RETRIES_MAX_COUNT,
  RETRIES_TIMEOUT,
  SERVICE_MESSAGES_LOOKUP_COUNT,
  TELEGRAM_BOT_TOKEN,
  TELEGRAM_CHAT_ID,
  TELEGRAM_UPDATE_CHAT_TITLE,
} from "./constants.js"
import {
  checkIsNight,
  checkIsOnline,
  formatDuration,
  formatTime,
  loadLastStatus,
  requestMessenger,
  saveLastStatus,
} from "./helpers/index.js"
import type { Host, PowerStatus } from "./types.js"

async function checkPower(host: Host, wasOnline?: boolean) {
  const { isOnline, reason } = await checkIsOnline(host)

  // Log only when the result differs from the previous check
  if (isOnline !== wasOnline) {
    isOnline
      ? console.log("🔋 Power is on!")
      : console.log(`🪫 Power is off! Connection failed: ${reason}.`)
  }

  return isOnline
}

async function confirmPowerStatus(
  host: Host,
  isOnline: boolean,
  statusChangedAt: number
) {
  console.log("🌀 Power status changed, confirming...")

  while (
    Date.now() - statusChangedAt <
    (isOnline ? ONLINE_CONFIRM_TIMEOUT : OFFLINE_CONFIRM_TIMEOUT)
  ) {
    await new Promise((resolve) => setTimeout(resolve, CHECK_INTERVAL))

    const { isOnline: isOnlineYet } = await checkIsOnline(host)

    if (isOnline !== isOnlineYet) {
      console.log("⚠️ Power status flapped back, ignoring change.")
      return false
    }
  }

  console.log("✅ Power status confirmed.")
  return true
}

function generateMessage(
  isOnline: boolean,
  statusChangedAt: number,
  lastStatus: Partial<PowerStatus>
) {
  console.log("🌀 Generating message...")

  const duration = lastStatus.statusChangedAt
    ? formatDuration(
        new Date(lastStatus.statusChangedAt).getTime(),
        statusChangedAt
      )
    : null
  const time = formatTime(statusChangedAt)

  return (
    isOnline
      ? [
          `⚡️ <b>Світло з'явилося!</b>`,
          `${POWER_ON_ICON} <code>${time}</code>`,
          duration && `\n${POWER_OFF_ICON} <i>${duration}</i>`,
        ]
      : [
          `⚡️ <b>Світло зникло!</b>`,
          `${POWER_OFF_ICON} <code>${time}</code>`,
          duration && `\n${POWER_ON_ICON} <i>${duration}</i>`,
        ]
  )
    .filter(Boolean)
    .join("\n")
}

async function updateChatTitle(isOnline: boolean) {
  if (!TELEGRAM_UPDATE_CHAT_TITLE) return

  try {
    const { result } = await requestMessenger<{ title: string }>("getChat")
    if (!result?.title) return

    const title = result.title.replace(
      new RegExp(`^(${CHAT_TITLE_ON_ICON}|${CHAT_TITLE_OFF_ICON})\\s*`, "u"),
      ""
    )

    await requestMessenger("setChatTitle", {
      title: `${isOnline ? CHAT_TITLE_ON_ICON : CHAT_TITLE_OFF_ICON} ${title}`,
    })

    await deleteServiceMessages()
  } catch (error) {
    console.error(`❌ Updating chat title failed: ${(error as Error).message}.`)
  }
}

type ChannelPost = {
  message_id: number
  chat: { id: number }
  pinned_message?: unknown
  new_chat_title?: string
}

async function deleteServiceMessages() {
  const { result = [] } = await requestMessenger<
    { channel_post?: ChannelPost }[]
  >("getUpdates", {
    offset: -SERVICE_MESSAGES_LOOKUP_COUNT,
    allowed_updates: ["channel_post"],
  })
  for (const { channel_post: post } of result) {
    if (!post?.pinned_message && !post?.new_chat_title) continue
    await requestMessenger("deleteMessage", {
      chat_id: post.chat.id,
      message_id: post.message_id,
    })
  }
}

async function sendNotification(message: string, retries = 0) {
  console.log("🌀 Sending notification...")

  try {
    const data = await requestMessenger("sendMessage", {
      text: message,
      parse_mode: "HTML",
      disable_notification: checkIsNight(),
    })

    if (!data.ok) throw Error(data.description)

    console.log("🟢 Notification sent.")
    return
  } catch (error) {
    console.error(
      `❌ Sending notification failed: ${(error as Error).message}.`
    )
  }

  if (retries < RETRIES_MAX_COUNT) {
    console.log("🌀 Try sending notification again...")
    await new Promise((resolve) => setTimeout(resolve, RETRIES_TIMEOUT))
    return await sendNotification(message, retries + 1)
  }

  throw Error(
    `❌ Sending notification failed after ${RETRIES_MAX_COUNT} retries.`
  )
}

async function run() {
  if (!IP) throw Error("❌ Missing IP.")
  if (!PORT) throw Error("❌ Missing PORT.")
  if (!TELEGRAM_BOT_TOKEN) throw Error("❌ Missing telegram bot token.")
  if (!TELEGRAM_CHAT_ID) throw Error("❌ Missing telegram chat id.")

  const host: Host = { ip: IP, port: PORT }
  const checkStartedAt = Date.now()

  let lastStatus = loadLastStatus()
  let lastCheck: boolean | undefined
  let checksCount = 0

  console.log("🌀 Checking power...")

  while (Date.now() - checkStartedAt < CHECK_DURATION) {
    const isOnline = await checkPower(host, lastCheck)
    lastCheck = isOnline
    checksCount++

    if (isOnline !== lastStatus.isOnline) {
      const statusChangedAt = Date.now()
      const isStatusChanged = await confirmPowerStatus(
        host,
        isOnline,
        statusChangedAt
      )

      if (isStatusChanged) {
        const message = generateMessage(isOnline, statusChangedAt, lastStatus)

        await updateChatTitle(isOnline)
        await sendNotification(message)

        lastStatus = {
          isOnline,
          statusChangedAt: new Date(statusChangedAt).toISOString(),
        }
        saveLastStatus(lastStatus)
      }
    }

    await new Promise((resolve) => setTimeout(resolve, CHECK_INTERVAL))
  }

  console.log(`✅ Checking power finished: ${checksCount} checks.`)
}

run().catch((error) => {
  console.error(error.message)
  process.exitCode = 1
})
