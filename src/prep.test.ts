import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import init, { RelateDb } from '@relate/relate-wasm'
import { reviewableRequirements } from './ai'
import { applyWalkthrough, judgeDate, resetWalkthrough, walkthroughSteps } from './demo'
import { graphRows, readImpact, readRows, writeGraph } from './graph'
import { fresh, mergeSkills, readBackup } from './model'
import { choosePrep, decodePrepPaths, readPrepPaths } from './prep'

test('production Cypher ignores three distractors and reorders after confirmed work', async () => {
  const wasm = await readFile(new URL('../node_modules/@relate/relate-wasm/relate_bg.wasm', import.meta.url))
  await init({ module_or_path: new Uint8Array(wasm) })
  const db = new RelateDb()
  const query = (cypher: string, params?: object) => readRows(db.execute(cypher, params ? JSON.stringify(params) : null))
  let workspace = fresh(true, judgeDate)
  function paths() {
    query(writeGraph, graphRows(workspace))
    return decodePrepPaths(query(readPrepPaths, { today: judgeDate }))
  }
  const snapshot = (budget = 25) => choosePrep(paths(), budget)
  try {
    const original = snapshot()
    assert.equal(original?.taskId, 'followup:round-screen')
    assert.equal(original?.paths[0]?.feedbackRoundId, 'round-screen')
    assert.deepEqual(original?.paths.map(path => path.jobId), ['job-northstar', 'job-form'])
    assert.equal(snapshot(10), undefined)
    workspace.tasks.push({ id: 'generic-sql', title: 'Skim a window function', skill: 'Window functions', minutes: 5, done: false, source: '', detail: '' })
    assert.equal(snapshot()?.taskId, 'followup:round-screen')
    assert.equal(snapshot(10)?.taskId, 'generic-sql')
    workspace.tasks = workspace.tasks.filter(task => task.id !== 'generic-sql')
    for (const step of walkthroughSteps) {
      workspace = applyWalkthrough(workspace, step, judgeDate, 'https://example.org')
      assert.equal(snapshot()?.taskId, step === 'sample' ? 'task-experiment' : original?.taskId, step)
    }
    const evidence = query(readImpact).filter(([, requirement]) => requirement === 'Window functions')
    assert.deepEqual(evidence.map(([job, , count]) => [job, count]), [['job:job-form', 1], ['job:job-northstar', 1]])
    assert.equal(snapshot()?.paths[0]?.jobId, 'job-northstar')
    assert.ok(paths().some(path => path.feedbackRoundId === 'round-form-screen' && path.jobId === 'job-form'))
    workspace.rounds = workspace.rounds.map(round => round.id === 'round-form-final' ? { ...round, date: judgeDate } : round)
    assert.equal(snapshot()?.taskId, 'followup:round-form-screen')
    assert.equal(snapshot()?.paths[0]?.feedbackRoundId, 'round-form-screen')

    workspace = fresh(true, judgeDate)
    workspace.tasks[0].done = true
    assert.ok(paths().some(path => path.practiced && path.feedbackRoundId === 'round-screen'))
    assert.equal(snapshot()?.taskId, 'task-experiment')
    workspace = applyWalkthrough(workspace, 'sample', judgeDate, 'https://example.org')
    assert.ok(!paths().some(path => path.practiced && path.feedbackRoundId === 'round-screen'))

    workspace = fresh(true, judgeDate)
    workspace.evidence.push({ id: 'generic-proof', title: 'Previously linked sample', skill: 'Window functions', url: 'https://example.org/sql', confirmed: true })
    snapshot()
    const remainingPaths = decodePrepPaths(query(readPrepPaths, { today: judgeDate }))
    assert.ok(remainingPaths.some(path => path.taskId === 'followup:round-screen' && path.jobId === 'job-northstar'))
    assert.ok(!remainingPaths.some(path => path.taskId === 'followup:round-screen' && path.jobId === 'job-form'))

    workspace = fresh(true, judgeDate)
    workspace.tasks = [{ ...workspace.tasks[0], skill: 'SQL fundamentals' }]
    const prerequisite = snapshot()?.paths[0]
    assert.deepEqual(prerequisite?.route.map(node => node.title), ['Experiment design', 'SQL fundamentals'])
    assert.equal(prerequisite?.jobId, 'job-northstar')
  } finally { db.free() }
})

test('confirmed aliases resolve role requirements and preserve backup compatibility', () => {
  const workspace = fresh(true, judgeDate)
  workspace.jobs[0].requirements.push('SQL windowing')
  const updated = readBackup(JSON.stringify(mergeSkills(workspace, 'SQL windowing', 'Window functions')))
  assert.deepEqual(updated.jobs[0].requirements, ['Window functions', 'Experiment design', 'Data storytelling'])
})

test('older sample workspaces can run and reset the full walkthrough', () => {
  const original = fresh(true, judgeDate)
  original.jobs = original.jobs.filter(job => job.id !== 'job-closed')
  original.tasks[0].id = 'task-window'
  const saved = walkthroughSteps.reduce((workspace, step) => applyWalkthrough(workspace, step, judgeDate, 'https://example.org'), original)
  const closedRound = saved.rounds.find(round => round.id === 'walkthrough-closed')
  assert.equal(saved.jobs.find(job => job.id === closedRound?.jobId)?.status, 'Closed')
  assert.equal(saved.evidence.find(item => item.id === 'walkthrough-sample')?.taskId, 'task-window')
  assert.deepEqual(resetWalkthrough(saved), original)
})

test('explicit negatives, preferred skills, and unrelated excerpts are excluded from required skills', () => {
  const source = 'SQL is required. No Snowflake experience required. Python is preferred. We are hiring a data analyst.'
  const examples = [
    { name: 'SQL', quote: 'SQL is required.', category: 'required' },
    { name: 'Snowflake', quote: 'No Snowflake experience required.', category: 'required' },
    { name: 'Python', quote: 'Python is preferred.', category: 'preferred' },
    { name: 'Kubernetes', quote: 'We are hiring a data analyst.', category: 'required' },
  ] as const
  assert.deepEqual(reviewableRequirements(source, [...examples]).map(item => item.name), ['SQL'])
})
