import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import init, { RelateDb } from '@relate/relate-wasm'
import { dependentPaths, findGraphNodes, graphRows, neighborhood, profileKey, readDependencies, readImpact, readRows, writeGraph } from './graph'
import { createBackupFile, fresh, readBackup, readBackupFile, removeRecord, streak } from './model'

test('Relate graph shows shared requirements, records evidence, and restores the same impact', async () => {
  const file = await readFile(new URL('../node_modules/@relate/relate-wasm/relate_bg.wasm', import.meta.url))
  await init({ module_or_path: new Uint8Array(file) })
  const db = new RelateDb()
  const query = (text: string, params?: object): unknown[][] => {
    return readRows(db.execute(text, params ? JSON.stringify(params) : null))
  }
  const data = fresh()
  const fixtures = () => query(readImpact).filter(([, skill]) => skill === 'Window functions')
  try {
    query(writeGraph, graphRows(data))
    assert.deepEqual(query(readDependencies), [['Experiment design', 'SQL fundamentals'], ['Window functions', 'SQL fundamentals']])
    assert.deepEqual(fixtures(), [['job:job-form', 'Window functions', 0, 0], ['job:job-northstar', 'Window functions', 0, 0]])
    data.evidence.push({id: 'asset', title: 'Rolling retention query', skill: 'window functions', url: 'https://example.com/query', confirmed: true})
    data.evidence.push({ id: 'note', title: 'Window function notes', skill: 'Window functions', url: '' })
    const restored = readBackup(JSON.stringify(data))
    query(writeGraph, graphRows(restored))
    assert.deepEqual(fixtures(), [['job:job-form', 'Window functions', 1, 1], ['job:job-northstar', 'Window functions', 1, 1]])
    query(writeGraph, graphRows(restored))
    assert.equal(fixtures().length, 2)
    assert.equal(JSON.stringify(restored), query('MATCH (w:Workspace) RETURN w.payload')[0][0])
    const custom = readBackup(JSON.stringify({ ...data, dependencies: [{ skill: 'Experiment design', prerequisite: 'Window functions' }, { skill: 'Window functions', prerequisite: 'SQL fundamentals' }] }))
    query(writeGraph, graphRows(custom))
    const edges = query(readDependencies).map(([skill, prerequisite]) => ({ skill: String(skill), prerequisite: String(prerequisite) }))
    assert.deepEqual(dependentPaths(edges, 'SQL fundamentals').get('experiment design'), ['SQL fundamentals', 'Window functions', 'Experiment design'])
    query(writeGraph, graphRows({ ...custom, dependencies: [] }))
    assert.deepEqual(query(readDependencies), [])
  } finally { db.free() }
})

test('a missed day preserves a streak, two consecutive misses end it, duplicate days do not count', () => {
  assert.deepEqual(streak(['2026-12-01', '2026-12-01', '2026-12-03'], '2026-12-04'), { current: 2, best: 2 })
  assert.deepEqual(streak(['2026-12-01', '2026-12-03'], '2026-12-06'), { current: 0, best: 2 })
})

test('restore accepts an empty workspace and rejects malformed or dangling records', () => {
  const data = fresh(false)
  assert.deepEqual(readBackup(JSON.stringify(data)), data)
  assert.throws(() => readBackup('{"version":1}'))
  data.rounds.push({ id: 'r1', jobId: 'absent', title: 'Test', date: '', reflection: '', feedback: '', done: false })
  assert.throws(() => readBackup(JSON.stringify(data)), /round without a job/)
})

test('restore accepts older backups and rejects circular prerequisites', () => {
  const data = fresh()
  assert.equal(readBackup(JSON.stringify(data)).dependencies, undefined)
  data.dependencies = [
    { skill: 'Foundations', prerequisite: 'Advanced' },
    { skill: 'Advanced', prerequisite: 'foundations' },
  ]
  assert.throws(() => readBackup(JSON.stringify(data)), /prerequisites cannot form a cycle/)
})

test('exported backups with multibyte text can be restored', async () => {
  const workspace = fresh(false)
  const today = '2026-12-05'
  workspace.entries.push({ id: 'entry', day: today, skill: 'Writing', text: '界'.repeat(700_000) })

  const exportFile = createBackupFile(workspace, today)
  assert.ok(exportFile.size > 2_000_000)
  assert.deepEqual(await readBackupFile(exportFile), { ...workspace, lastBackup: today })
  const olderExport = new Blob([JSON.stringify(workspace, null, 2)])
  assert.deepEqual(await readBackupFile(olderExport), workspace)
})

test('the workspace graph connects jobs, interview follow-ups, practice, and evidence', () => {
  const data = fresh()
  data.tasks.push({ ...data.tasks[0], id: 'followup:round-1' })
  data.entries.push({ ...data.entries[0], id: 'debrief:round-1' })
  const graph = graphRows(data)
  const all = neighborhood(graph, profileKey, graph.nodes.length)
  assert.equal(all.nodes.length, graph.nodes.length)
  const around = neighborhood(graph, 'round:round-1', 2)
  for (const key of ['job:job-northstar', 'task:followup:round-1', 'entry:debrief:round-1', 'skill:window functions']) {
    assert.ok(around.nodes.some(node => node.key === key), key)
  }
  assert.ok(graph.links.some(link => link.from === 'evidence:proof-1' && link.kind === 'notes'))
  assert.ok(graph.links.some(link => link.from === 'skill:window functions' && link.to === 'skill:sql fundamentals' && link.kind === 'builds-on'))
})

test('Find searches all graph records independently of the visible neighborhood', () => {
  const graph = graphRows(fresh())
  const visible = neighborhood(graph, 'round:round-1', 1)
  assert.ok(visible.nodes.length < graph.nodes.length)
  assert.ok(!visible.nodes.some(node => node.key === 'evidence:proof-1'))
  const find = (query: string) => findGraphNodes(graph.nodes, query, kind => kind)
  assert.deepEqual(find('EVIDENCE retention').map(node => node.key), ['evidence:proof-1'])
  assert.deepEqual(find('window skill').map(node => node.key), ['skill:window functions'])
  assert.deepEqual(find('  '), graph.nodes)
  assert.deepEqual(find('no-matching-result'), [])
})

test('removing a job removes its rounds and preserves independent practice and evidence', () => {
  const data = fresh()
  const job = data.jobs[0]
  const updated = removeRecord(data, { kind: 'job', id: job.id, title: job.title })
  assert.equal(updated.jobs.some(item => item.id === job.id), false)
  assert.equal(updated.rounds.some(item => item.jobId === job.id), false)
  assert.deepEqual(updated.entries, data.entries)
  assert.deepEqual(updated.evidence, data.evidence)
  assert.deepEqual(readBackup(JSON.stringify(updated)), updated)
})
