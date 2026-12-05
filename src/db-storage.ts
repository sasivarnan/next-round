import type { RelateDb } from '@relate/relate-wasm'
import { graphRows, graphVersion, readDependencies, readGraphLinks, readGraphNodes, readImpact, readRows, writeGraph, type Impact, type RecordKind, type WorkspaceGraph } from './graph'
import { dayAt, fresh, readBackup, type SkillDependency, type Workspace } from './model'

import { decodePrepPaths, readPrepPaths, type PrepPath } from './prep'

export type Snapshot = { value: Workspace; impact: Impact[]; dependencies: SkillDependency[]; graph: WorkspaceGraph; prepPaths: PrepPath[]; revision: string }
export type WorkspaceRequest = { op: 'load' } | { op: 'save'; data: Workspace; expectedRevision: string }
export type WorkspaceReply = { id: number } & ({ snapshot: Snapshot } | { error: string })

const workspaceUri = 'opfs://next-round'
const lockRetryDelaysMs = [100, 250, 600, 1100]
type WorkspaceHandle = Pick<RelateDb, 'execute' | 'free'>

async function openWorkspace(open: (uri: string) => Promise<WorkspaceHandle>) {
  for (const retryDelay of [...lockRetryDelaysMs, undefined]) {
    try {
      return await open(workspaceUri)
    } catch (error) {
      if (!(error instanceof Error) || !(error.name === 'RelateLocked' || error.message.includes('storage locked: ' + workspaceUri))) throw error
      if (retryDelay === undefined) throw new Error('An older Next Round tab is holding the workspace open. Close or refresh your other Next Round tabs, then try again. Keep your site data.')
      await new Promise(resolve => setTimeout(resolve, retryDelay))
    }
  }
  throw new Error('Could not open the workspace.')
}

async function revisionOf(payload: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(payload))
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')
}

export async function runWorkspaceOperation(request: WorkspaceRequest, open: (uri: string) => Promise<WorkspaceHandle>): Promise<Snapshot> {
  const db = await openWorkspace(open)
  try {
    const query = (text: string, params?: object) => readRows(db.execute(text, params ? JSON.stringify(params) : undefined))
    const record = query("MATCH (w:Workspace {key: 'local'}) RETURN w.payload, w.graphVersion")[0]
    let payload = record?.[0] as string | undefined
    if (request.op === 'save') {
      if (payload === undefined || await revisionOf(payload) !== request.expectedRevision) {
        throw new Error('Another tab changed the workspace. Copy any unsaved text, then reload Next Round and review the latest changes before saving again.')
      }
      const rows = graphRows(readBackup(JSON.stringify(request.data)))
      query(writeGraph, rows)
      payload = rows.payload
    } else if (payload === undefined || Number(record?.[1]) < graphVersion || record?.[1] == null) {
      const rows = graphRows(payload === undefined ? { ...fresh(false), needsSetup: true } : readBackup(payload))
      query(writeGraph, rows)
      payload = rows.payload
    }
    const value = readBackup(payload)
    const impact = query(readImpact).map(([job, skill, evidence, notes]) => ({ jobId: String(job).slice(4), skill: String(skill), evidence: Number(evidence), notes: Number(notes) }))
    const dependencies = query(readDependencies).map(([skill, prerequisite]) => ({ skill: String(skill), prerequisite: String(prerequisite) }))
    const graph = {
      nodes: query(readGraphNodes).map(([key, kind, title]) => ({ key: String(key), kind: String(kind) as RecordKind, title: String(title) })),
      links: query(readGraphLinks).map(([from, to, kind]) => ({ from: String(from), to: String(to), kind: String(kind) })),
    }
    const prepPaths = decodePrepPaths(query(readPrepPaths, { today: dayAt(new Date(), value.profile.zone) }))
    return { value, impact, dependencies, graph, prepPaths, revision: await revisionOf(payload) }
  } finally {
    db.free()
  }
}
