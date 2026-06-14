import { SSE_URL } from './config.js'

export class SSEClient {
  constructor() {
    this.source = null
    this.connected = false
    this.handlers = {}
  }

  connect() {
    if (this.source) this.source.close()

    this.source = new EventSource(SSE_URL)

    this.source.onopen = () => {
      this.connected = true
      this._emit('connect')
    }

    this.source.onerror = () => {
      this.connected = false
      this._emit('disconnect')
    }

    const events = ['location', 'alert', 'device', 'track', 'env']
    for (const evt of events) {
      this.source.addEventListener(evt, (e) => {
        try {
          const data = JSON.parse(e.data)
          this._emit(evt, data)
        } catch (err) {
          console.error('[SSE] parse error:', err)
        }
      })
    }
  }

  on(event, cb) {
    if (!this.handlers[event]) this.handlers[event] = []
    this.handlers[event].push(cb)
  }

  _emit(event, data) {
    const cbs = this.handlers[event]
    if (cbs) cbs.forEach(cb => cb(data))
  }

  disconnect() {
    if (this.source) {
      this.source.close()
      this.source = null
    }
    this.connected = false
  }
}
