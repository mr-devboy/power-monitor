import fs from "node:fs"
import path from "node:path"

export function loadJson<T>(file: string): T | null {
  if (!fs.existsSync(file)) return null

  return JSON.parse(fs.readFileSync(file, "utf8").trim()) as T
}

export function saveJson(file: string, value: unknown) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, JSON.stringify(value))
}
