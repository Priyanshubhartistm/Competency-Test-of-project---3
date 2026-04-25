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

// Nostr relay message types
type RelayMessage =
  | ['EVENT', string, NostrEvent]
  | ['EOSE', string]
  | ['NOTICE', string]
  | ['CLOSED', string, string]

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
   * The timeout prevents hanging if the relay never sends EOSE.
   */
  fetch(filter: NostrFilter, timeoutMs = 10000): Promise<NostrEvent[]> {
    return new Promise((resolve, reject) => {
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
        return reject(new Error('not connected'))
      }

      const subId = `sub_${++this.subCounter}`
      const events: NostrEvent[] = []

      const timer = setTimeout(() => {
        cleanup()
        resolve(events) // return whatever we got before timeout
      }, timeoutMs)

      const handler = (raw: WebSocket.Data) => {
        let msg: RelayMessage
        try {
          msg = JSON.parse(raw.toString())
        } catch {
          return
        }

        if (msg[0] === 'EVENT' && msg[1] === subId) {
          events.push(msg[2])
        }

        if (msg[0] === 'EOSE' && msg[1] === subId) {
          cleanup()
          resolve(events)
        }
      }

      const cleanup = () => {
        clearTimeout(timer)
        this.ws?.removeListener('message', handler)
        // close the subscription on the relay side
        this.ws?.send(JSON.stringify(['CLOSE', subId]))
      }

      this.ws.on('message', handler)
      this.ws.send(JSON.stringify(['REQ', subId, filter]))
    })
  }

  close() {
    this.ws?.close()
  }
}
