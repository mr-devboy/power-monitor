import net, { type TcpSocketConnectOpts } from "node:net"

import { REQUEST_TIMEOUT } from "../constants.js"
import type { Host } from "../types.js"

export function checkIsOnline(
  { ip, port }: Host,
  timeout: number = REQUEST_TIMEOUT
) {
  return new Promise<{ isOnline: boolean; reason?: string }>((resolve) => {
    const socket = new net.Socket()
    let settled = false

    const finish = (isOnline: boolean, reason?: string) => {
      if (settled) return
      settled = true
      socket.destroy()
      resolve({ isOnline, reason })
    }

    socket.setTimeout(timeout)
    socket.on("connect", () => finish(true))
    socket.on("timeout", () => finish(false, `timeout after ${timeout}ms`))
    socket.on("error", (error) => finish(false, error.message))

    const options = {} as TcpSocketConnectOpts
    if (ip) options.host = String(ip)
    if (port) options.port = Number(port)

    socket.connect(options)
  })
}
