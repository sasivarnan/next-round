import type { Snapshot, WorkspaceReply, WorkspaceRequest } from './db-storage'

export type { Snapshot } from './db-storage'

export function connectWorkspace() {
  const worker = new Worker(new URL('./db.worker.ts', import.meta.url), { type: 'module' })
  let nextRequestId = 0
  let connectionError: Error | undefined
  const pendingRequests = new Map<number, { resolve: (snapshot: Snapshot) => void; reject: (error: Error) => void }>()

  worker.onmessage = ({ data }: MessageEvent<WorkspaceReply>) => {
    const request = pendingRequests.get(data.id)
    if (!request) return
    pendingRequests.delete(data.id)
    if ('error' in data) request.reject(new Error(data.error))
    else request.resolve(data.snapshot)
  }

  function closeConnection(error: Error) {
    if (connectionError) return
    connectionError = error
    worker.terminate()
    for (const request of pendingRequests.values()) request.reject(error)
    pendingRequests.clear()
  }

  function handleWorkerFailure() {
    closeConnection(new Error('The local database stopped responding. Copy any unsaved text, then reload Next Round to check your latest changes.'))
  }

  worker.onerror = handleWorkerFailure
  worker.onmessageerror = handleWorkerFailure

  return {
    request(message: WorkspaceRequest) {
      if (connectionError) return Promise.reject(connectionError)
      return new Promise<Snapshot>((resolve, reject) => {
        const id = ++nextRequestId
        pendingRequests.set(id, { resolve, reject })
        try {
          worker.postMessage({ id, ...message })
        } catch (error) {
          pendingRequests.delete(id)
          reject(error)
        }
      })
    },
    close() { closeConnection(new Error('The local database connection closed.')) },
  }
}
