import { STATUS_ARTIFACT_FILE } from "../constants.js"
import type { PowerStatus } from "../types.js"
import { loadJson, saveJson } from "../utils.js"

export function loadLastStatus(): Partial<PowerStatus> {
  console.log("🌀 Loading last status...")

  try {
    const status = loadJson<Partial<PowerStatus>>(STATUS_ARTIFACT_FILE)
    if (!status) throw Error("no status file")

    console.log("✅ Loading last status finished.")
    return status
  } catch (error) {
    console.error(
      `❌ Loading last status failed: ${(error as Error).message}. Treating as unknown.`
    )
    return {}
  }
}

export function saveLastStatus(status: Partial<PowerStatus>) {
  console.log("🌀 Saving status...")

  saveJson(STATUS_ARTIFACT_FILE, status)

  console.log("✅ Saving status finished.")
}
