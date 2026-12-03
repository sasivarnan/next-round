import type { Snapshot, WorkspaceRequest } from './db-storage'

export type { Snapshot } from './db-storage'

export function connect() {
  const worker = new Worker(new URL('./db.worker.ts', import.meta.url), { type: 'module' })
  let sequence = 0
  const requests = new Map<number, { resolve: (snapshot: Snapshot) => void; reject: (error: Error) => void }>()
  worker.onmessage = ({ data }) => {
    const request = requests.get(data.id)
    if (!request) return
    requests.delete(data.id)
    if (data.error) request.reject(new Error(data.error))
    else request.resolve(data)
  }
  const fail = () => {
    for (const entry of requests.values()) entry.reject(new Error('The local database worker closed.'))
    requests.clear()
  }
  worker.onerror = fail
  return {
    request(message: WorkspaceRequest) {
      return new Promise<Snapshot>((resolve, reject) => {
        const id = ++sequence
        requests.set(id, { resolve, reject })
        worker.postMessage({ id, ...message })
      })
    },
    close() { worker.terminate(); fail() },
  }
}
