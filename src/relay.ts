import WebSocket from 'ws'

export interface NostrEvent {
  id: string
  pubkey: string
  created_at: number
  kind: number
  tags: string[][]
  content: string
  sig: string
}

interface NostrFilter {
  kinds?: number[]
  authors?: string[]
  limit?: number
}

/**
 * Minimal Nostr relay client. Connects via WebSocket, sends REQ/CLOSE,
 * and collects events until EOSE (End Of Stored Events).
 */
export class RelayConnection {
  private ws: WebSocket | null = null
  private subCounter = 0

  constructor(private url: string) {}

  connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.ws = new WebSocket(this.url)
      this.ws.on('open', () => resolve())
      this.ws.on('error', (err) => reject(err))
    })
  }

  /**
   * Subscribe with a filter, collect all events until EOSE, then auto-close
   * the subscription. Returns the collected events.
   *
   * Resolves on: EOSE, timeout, relay CLOSED message, or WebSocket close.
   */
  fetch(filter: NostrFilter, timeoutMs = 15000): Promise<NostrEvent[]> {
    return new Promise((resolve, reject) => {
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
        return reject(new Error('not connected'))
      }

      const subId = `sub_${++this.subCounter}`
      const events: NostrEvent[] = []
      let resolved = false

      const done = () => {
        if (resolved) return
        resolved = true
        clearTimeout(timer)
        this.ws?.removeListener('message', onMessage)
        this.ws?.removeListener('close', onClose)
        try {
          if (this.ws?.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify(['CLOSE', subId]))
          }
        } catch {}
        resolve(events)
      }

      const timer = setTimeout(done, timeoutMs)

      const onClose = () => done()

      const onMessage = (raw: WebSocket.Data) => {
        let msg: any[]
        try {
          msg = JSON.parse(raw.toString())
        } catch {
          return
        }
        if (!Array.isArray(msg)) return

        if (msg[0] === 'EVENT' && msg[1] === subId) {
          events.push(msg[2])
        } else if (msg[0] === 'EOSE' && msg[1] === subId) {
          done()
        } else if (msg[0] === 'CLOSED' && msg[1] === subId) {
          done()
        }
      }

      this.ws.on('message', onMessage)
      this.ws.on('close', onClose)
      this.ws.send(JSON.stringify(['REQ', subId, filter]))
    })
  }

  close() {
    this.ws?.close()
  }
}
