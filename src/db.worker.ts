import init, { RelateDb } from '@relate/relate-wasm'
import wasm from '@relate/relate-wasm/relate_bg.wasm?url'
import { runWorkspaceOperation, type WorkspaceRequest } from './db-storage'

let initialized: ReturnType<typeof init> | undefined
let pending = Promise.resolve()

self.onmessage = ({ data: message }: MessageEvent<WorkspaceRequest & { id: number }>) => {
  pending = pending.then(async () => {
    try {
      await (initialized ??= init({ module_or_path: wasm }))
      const run = () => runWorkspaceOperation(message, uri => RelateDb.open(uri))
      const snapshot = navigator.locks ? await navigator.locks.request('next-round:database', run) : await run()
      self.postMessage({ id: message.id, ...snapshot })
    } catch (error) {
      self.postMessage({ id: message.id, error: error instanceof Error ? error.message : String(error) })
    }
  })
}
