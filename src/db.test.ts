import assert from 'node:assert/strict'
import { test } from 'node:test'
import { connectWorkspace } from './db'

test('worker failure rejects both in-flight and future requests', async t => {
  class TestWorker {
    static current: TestWorker
    onerror?: () => void
    terminated = false

    constructor() { TestWorker.current = this }
    postMessage() {}
    terminate() { this.terminated = true }
  }

  const installedWorker = Object.getOwnPropertyDescriptor(globalThis, 'Worker')
  Object.defineProperty(globalThis, 'Worker', { configurable: true, value: TestWorker })
  t.after(() => {
    if (installedWorker) Object.defineProperty(globalThis, 'Worker', installedWorker)
    else Reflect.deleteProperty(globalThis, 'Worker')
  })

  const connection = connectWorkspace()
  const pending = connection.request({ op: 'load' })
  TestWorker.current.onerror?.()

  assert.equal(TestWorker.current.terminated, true)
  await assert.rejects(pending, /local database stopped responding/)
  await assert.rejects(connection.request({ op: 'load' }), /local database stopped responding/)
})
