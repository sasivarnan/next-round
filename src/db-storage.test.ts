import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import init, { RelateDb } from '@relate/relate-wasm'
import { runWorkspaceOperation } from './db-storage'
import { profileKey } from './graph'
import { fresh } from './model'

test('Relate reopens the same OPFS store and rejects stale writes without keeping the lock', async t => {
  const files = new Map<string, Uint8Array>()
  const locked = new Set<string>()
  let contention = 0

  const directory = (path: string) => ({
    async getDirectoryHandle(name: string) { return directory(path + '/' + name) },
    async getFileHandle(name: string) {
      const key = path + '/' + name
      if (!files.has(key)) files.set(key, new Uint8Array())
      return {
        async createSyncAccessHandle() {
          if (locked.has(key)) {
            contention++
            throw new DOMException('Already open', 'NoModificationAllowedError')
          }
          locked.add(key)
          return {
            getSize() { return files.get(key)!.byteLength },
            close() { locked.delete(key) },
            flush() {},
            truncate(size: number) {
              const copy = new Uint8Array(size)
              copy.set(files.get(key)!.subarray(0, size))
              files.set(key, copy)
            },
            read(target: Uint8Array, { at }: { at: number }) {
              const data = files.get(key)!.subarray(at, at + target.length)
              target.set(data)
              return data.length
            },
            write(source: Uint8Array, { at }: { at: number }) {
              const existing = files.get(key)!
              const data = new Uint8Array(Math.max(existing.length, at + source.length))
              data.set(existing)
              data.set(source, at)
              files.set(key, data)
              return source.length
            },
          }
        },
      }
    },
  })

  class WorkerScope { performance = globalThis.performance }
  const globals = {
    DedicatedWorkerGlobalScope: WorkerScope,
    self: new WorkerScope(),
    navigator: { storage: { getDirectory: async () => directory('') } },
  }
  for (const [key, value] of Object.entries(globals)) {
    const original = Object.getOwnPropertyDescriptor(globalThis, key)
    Object.defineProperty(globalThis, key, { configurable: true, value })
    t.after(() => {
      if (original) Object.defineProperty(globalThis, key, original)
      else Reflect.deleteProperty(globalThis, key)
    })
  }

  const file = await readFile(new URL('../node_modules/@relate/relate-wasm/relate_bg.wasm', import.meta.url))
  await init({ module_or_path: file })
  const open = (uri: string) => RelateDb.open(uri)
  const oldTab = await open('opfs://next-round')
  const empty = await runWorkspaceOperation({ op: 'load' }, () => RelateDb.open('opfs://fresh-workspace'))
  assert.equal(empty.value.needsSetup, true)
  assert.deepEqual(empty.value.jobs, [])
  assert.deepEqual(empty.value.entries, [])
  const legacy = { ...fresh(), profile: { ...fresh().profile, name: 'Existing profile' } }
  const inserted = JSON.parse(oldTab.execute("CREATE (:Workspace {key: 'local', payload: $payload})", JSON.stringify({ payload: JSON.stringify(legacy) })))
  assert.equal(inserted.error, null)
  const initial = runWorkspaceOperation({ op: 'load' }, open)
  setTimeout(() => oldTab.free(), 50)
  const first = await initial
  assert.ok(contention >= 1)
  assert.deepEqual(first.value, legacy)
  assert.ok(first.graph.nodes.some(node => node.key === profileKey && node.title === legacy.profile.name))
  assert.equal(locked.size, 0)

  const second = await runWorkspaceOperation({ op: 'load' }, open)
  assert.equal(first.revision, second.revision)
  const edited = { ...first.value, profile: { ...first.value.profile, name: 'Updated name' } }
  const saved = await runWorkspaceOperation({ op: 'save', data: edited, expectedRevision: first.revision }, open)
  assert.notEqual(saved.revision, first.revision)

  await assert.rejects(
    runWorkspaceOperation({ op: 'save', data: second.value, expectedRevision: second.revision }, open),
    /Another tab changed the workspace/
  )
  assert.equal(locked.size, 0)
  const reloaded = await runWorkspaceOperation({ op: 'load' }, open)
  assert.deepEqual(reloaded, saved)
  assert.equal(locked.size, 0)
})
