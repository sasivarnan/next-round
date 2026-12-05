import init, { RelateDb } from '@relate/relate-wasm'
import wasm from '@relate/relate-wasm/relate_bg.wasm?url'
import { runWorkspaceOperation, type WorkspaceReply, type WorkspaceRequest } from './db-storage'

let initializeRelate: ReturnType<typeof init> | undefined
let operationQueue = Promise.resolve()

self.onmessage = ({ data: message }: MessageEvent<WorkspaceRequest & { id: number }>) => {
  operationQueue = operationQueue.then(async () => {
    try {
      await (initializeRelate ??= init({ module_or_path: wasm }))
      const run = () => runWorkspaceOperation(message, uri => RelateDb.open(uri))
      const snapshot = navigator.locks ? await navigator.locks.request('next-round:database', run) : await run()
      self.postMessage({ id: message.id, snapshot } satisfies WorkspaceReply)
    } catch (error) {
      self.postMessage({ id: message.id, error: error instanceof Error ? error.message : String(error) } satisfies WorkspaceReply)
    }
  })
}
