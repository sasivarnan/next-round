import { isActiveJob, safeUrl, skillDependencies, skillKey, skillNames, type SkillDependency, type Workspace } from './model'

export type RecordKind = 'profile' | 'job' | 'skill' | 'task' | 'entry' | 'round' | 'evidence'
export type GraphNode = { key: string; kind: RecordKind; title: string }
export type GraphLink = { from: string; to: string; kind: string }
export type WorkspaceGraph = { nodes: GraphNode[]; links: GraphLink[] }
export const profileKey = 'profile:local'
export const graphVersion = 5

export function graphRows(data: Workspace) {
  const nodes: (GraphNode & { active?: boolean; ready?: boolean; practiced?: boolean; minutes?: number; pending?: boolean; date?: string; hasFeedback?: boolean })[] = [{ key: profileKey, kind: 'profile', title: data.profile.name || 'My workspace' }]
  const links: GraphLink[] = []
  const skill = (name: string) => 'skill:' + skillKey(name)
  const link = (from: string, to: string, kind: string) => links.push({ from, to, kind })
  for (const title of skillNames(data)) nodes.push({ key: skill(title), kind: 'skill', title })
  const add = (kind: RecordKind, id: string, title: string, skills: string[], relation: string, metadata = {}) => {
    const key = kind + ':' + id
    nodes.push({ key, kind, title, ...metadata })
    for (const name of skills.filter(Boolean)) link(key, skill(name), relation)
    return key
  }
  for (const j of data.jobs) link(profileKey, add('job', j.id, j.title, j.requirements, 'requires', { active: isActiveJob(j) }), 'targets')
  for (const name of data.profile.skills.filter(name => name.trim())) link(profileKey, skill(name), 'knows')
  const tasks = new Set(data.tasks.map(task => task.id))
  const entries = new Set(data.entries.map(entry => entry.id))
  for (const t of data.tasks) {
    const key = add('task', t.id, t.title, [t.skill], 'practices', { ready: !t.done && t.showToday !== false, practiced: t.done, minutes: t.minutes })
    if (entries.has('complete:' + t.id)) link('entry:complete:' + t.id, key, 'completes')
  }
  for (const e of data.entries) {
    const title = e.text.length > 68 ? e.text.slice(0, 67).trimEnd() + '…' : e.text
    const key = add('entry', e.id, title, [e.skill], 'reports')
    if (tasks.has('checkin:' + e.id)) link(key, 'task:checkin:' + e.id, 'next-step')
  }
  for (const e of data.evidence) {
    const linked = Boolean(e.confirmed && safeUrl(e.url))
    const key = 'evidence:' + e.id
    nodes.push({ key, kind: 'evidence', title: e.title })
    link(key, skill(e.skill), linked ? 'demonstrates' : 'notes')
    if (e.taskId && tasks.has(e.taskId)) link('task:' + e.taskId, key, 'produced')
  }
  for (const r of data.rounds) {
    const key = add('round', r.id, r.title, [], '', { pending: !r.done && Boolean(r.date), date: r.date, hasFeedback: Boolean(r.feedback.trim() || r.reflection.trim()) })
    link(key, 'job:' + r.jobId, 'belongs-to')
    if (tasks.has('followup:' + r.id)) link(key, 'task:followup:' + r.id, 'next-step')
    if (entries.has('debrief:' + r.id)) link('entry:debrief:' + r.id, key, 'debriefs')
  }
  for (const edge of skillDependencies(data)) link(skill(edge.skill), skill(edge.prerequisite), 'builds-on')

  // Give every connected component a path to the workspace without linking every record to it.
  const neighbors = adjacency(links)
  const seen = new Set<string>()
  for (const node of nodes) {
    if (seen.has(node.key)) continue
    if (node.key !== profileKey) link(profileKey, node.key, 'includes')
    const pending = [node.key]
    seen.add(node.key)
    for (const key of pending) {
      for (const neighbor of neighbors.get(key) ?? []) {
        if (seen.has(neighbor)) continue
        seen.add(neighbor)
        pending.push(neighbor)
      }
    }
  }
  return { nodes, links, payload: JSON.stringify(data), graphVersion }
}

export function adjacency(links: GraphLink[]) {
  const neighbors = new Map<string, string[]>()
  for (const { from, to } of links) {
    for (const [key, other] of [[from, to], [to, from]]) {
      const list = neighbors.get(key) ?? []
      list.push(other)
      neighbors.set(key, list)
    }
  }
  return neighbors
}

export function neighborhood(graph: WorkspaceGraph, focus: string, depth: number): WorkspaceGraph {
  const neighbors = adjacency(graph.links)
  const seen = new Set([focus])
  let frontier = [focus]
  for (let hop = 0; hop < depth && frontier.length; hop++) {
    const next: string[] = []
    for (const key of frontier) for (const neighbor of neighbors.get(key) ?? []) {
      if (seen.has(neighbor)) continue
      seen.add(neighbor)
      next.push(neighbor)
    }
    frontier = next
  }
  return { nodes: graph.nodes.filter(node => seen.has(node.key)), links: graph.links.filter(link => seen.has(link.from) && seen.has(link.to)) }
}

export function findGraphNodes(nodes: GraphNode[], query: string, kindLabel: (kind: RecordKind) => string) {
  const terms = query.toLocaleLowerCase().trim().split(/\s+/).filter(Boolean)
  if (!terms.length) return nodes
  return nodes.filter(node => {
    const searchable = (node.title + ' ' + kindLabel(node.kind)).toLocaleLowerCase()
    return terms.every(term => searchable.includes(term))
  })
}

export const readGraphNodes = 'MATCH (n:Record) RETURN n.key, n.kind, n.title ORDER BY n.key'
export const readGraphLinks = 'MATCH (a:Record)-[r:RELATED]->(b:Record) RETURN a.key, b.key, r.kind ORDER BY a.key, b.key, r.kind'

export const writeGraph = `
MERGE (w:Workspace {key: 'local'})
SET w.payload = $payload, w.graphVersion = $graphVersion
WITH w
CALL () {
  MATCH (n:Record)
  DETACH DELETE n
  RETURN count(*) AS removed
}
CALL () {
  UNWIND $nodes AS row
  CREATE (n:Record {key: row.key, kind: row.kind, title: row.title})
  SET n.active = row.active, n.ready = row.ready, n.practiced = row.practiced, n.minutes = row.minutes,
      n.pending = row.pending, n.date = row.date, n.hasFeedback = row.hasFeedback
  RETURN count(*) AS records
}
CALL () {
  UNWIND $links AS row
  MATCH (a:Record {key: row.from}), (b:Record {key: row.to})
  MERGE (a)-[:RELATED {kind: row.kind}]->(b)
  RETURN count(*) AS links
}
RETURN records, links
`

export const readImpact = `
MATCH (job:Record {kind: 'job'})-[r:RELATED {kind: 'requires'}]->(s:Record {kind: 'skill'})
OPTIONAL MATCH (proof:Record {kind: 'evidence'})-[:RELATED {kind: 'demonstrates'}]->(s)
WITH job, s, count(DISTINCT proof) AS evidence
OPTIONAL MATCH (note:Record {kind: 'evidence'})-[:RELATED {kind: 'notes'}]->(s)
RETURN job.key, s.title, evidence, count(DISTINCT note)
ORDER BY job.key, s.title
`

export const readDependencies = `
MATCH (s:Record {kind: 'skill'})-[:RELATED {kind: 'builds-on'}]->(p:Record {kind: 'skill'})
RETURN s.title, p.title
ORDER BY s.title, p.title
`

export function dependentPaths(edges: SkillDependency[], focus: string) {
  const dependents = new Map<string, string[]>()
  for (const { skill, prerequisite } of edges) {
    const key = skillKey(prerequisite)
    const list = dependents.get(key) ?? []
    list.push(skill)
    dependents.set(key, list)
  }
  const paths = new Map([[skillKey(focus), [focus]]])
  const queue = [focus]
  for (const prerequisite of queue) {
    const preceding = paths.get(skillKey(prerequisite))!
    for (const skill of dependents.get(skillKey(prerequisite)) ?? []) {
      const key = skillKey(skill)
      if (paths.has(key)) continue
      paths.set(key, [...preceding, skill])
      queue.push(skill)
    }
  }
  return paths
}

export type Impact = { jobId: string; skill: string; evidence: number; notes: number }

export function readRows(raw: string): unknown[][] {
  const result = JSON.parse(raw) as {
    columns: string[];
    rows: Record<string, unknown>[];
    error: { message?: string } | string | null;
  }
  if (result.error) {
    throw new Error(typeof result.error === 'string' ? result.error : result.error.message ?? JSON.stringify(result.error))
  }
  return result.rows.map(row => result.columns.map(column => row[column]))
}
