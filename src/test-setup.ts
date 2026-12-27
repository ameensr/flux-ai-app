// src/test-setup.ts
// Vitest global test setup.
// Provides WebSocket for Node.js < 22 so the Supabase Realtime client
// can initialize without throwing in the test environment.

if (typeof globalThis.WebSocket === 'undefined') {
  // Minimal WebSocket stub — enough for Supabase Realtime to initialize.
  // Tests that actually exercise real-time features should mock supabase.ts.
  class StubWebSocket extends EventTarget {
    static readonly CONNECTING = 0 as const
    static readonly OPEN = 1 as const
    static readonly CLOSING = 2 as const
    static readonly CLOSED = 3 as const

    readonly CONNECTING = 0 as const
    readonly OPEN = 1 as const
    readonly CLOSING = 2 as const
    readonly CLOSED = 3 as const

    readyState: 0 | 1 | 2 | 3 = StubWebSocket.CONNECTING
    protocol = ''
    url: string
    binaryType: BinaryType = 'blob'
    bufferedAmount = 0
    extensions = ''

    onopen: ((ev: Event) => void) | null = null
    onclose: ((ev: CloseEvent) => void) | null = null
    onmessage: ((ev: MessageEvent) => void) | null = null
    onerror: ((ev: Event) => void) | null = null

    constructor(url: string) {
      super()
      this.url = url
    }

    send(_data: string | ArrayBufferLike | Blob | ArrayBufferView): void {}
    close(_code?: number, _reason?: string): void {
      this.readyState = StubWebSocket.CLOSED
    }
  }

  // @ts-expect-error – Node.js test environment stub
  globalThis.WebSocket = StubWebSocket
}
