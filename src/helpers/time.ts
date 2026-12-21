export function formatDuration(startTime: number, endTime: number) {
  const minutes = Math.floor((endTime - startTime) / (1_000 * 60))

  return new Intl.DurationFormat("uk", { style: "short" }).format({
    days: Math.floor(minutes / (60 * 24)),
    hours: Math.floor(minutes / 60) % 24,
    minutes: minutes % 60,
  })
}

export function formatTime(timestamp: number): string {
  return new Date(timestamp).toLocaleString("uk-UA", {
    timeZone: "Europe/Kyiv",
    hour: "2-digit",
    minute: "2-digit",
  })
}

export function checkIsNight() {
  const hours = new Date().toLocaleString("en-US", {
    timeZone: "Europe/Kyiv",
    hour: "numeric",
    hour12: false,
  })
  return Number(hours) >= 22 || Number(hours) < 8
}
