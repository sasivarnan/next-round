import { profileKey } from './graph'

export type PrepPath = {
  taskId: string; jobId: string; requirement: string; route: { key: string; title: string }[]
  minutes: number; interview: string; practiced: boolean; feedbackRoundId?: string
}

export type PrepPick = { taskId: string; minutes: number; paths: PrepPath[] }

export const readPrepPaths = `
MATCH (task:Record {kind: 'task'})-[:RELATED {kind: 'practices'}]->(skill:Record {kind: 'skill'})
WHERE task.ready = true OR task.practiced = true
MATCH (job:Record {kind: 'job', active: true})-[:RELATED {kind: 'requires'}]->(required:Record {kind: 'skill'})
MATCH p = (required)-[:RELATED*0..5]->(skill)
WHERE all(edge IN relationships(p) WHERE edge.kind = 'builds-on')
OPTIONAL MATCH (feedback:Record {kind: 'round', hasFeedback: true})-[:RELATED {kind: 'next-step'}]->(task)
WHERE EXISTS { MATCH (feedback)-[:RELATED {kind: 'belongs-to'}]->(job) }
  AND NOT EXISTS {
    MATCH (task)-[:RELATED {kind: 'produced'}]->(:Record {kind: 'evidence'})-[:RELATED {kind: 'demonstrates'}]->(skill)
  }
WITH task, job, required, skill, p, feedback
WHERE feedback IS NOT NULL OR (task.ready = true AND NOT EXISTS {
  MATCH (:Record {kind: 'evidence'})-[:RELATED {kind: 'demonstrates'}]->(required)
})
OPTIONAL MATCH (round:Record {kind: 'round', pending: true})-[:RELATED {kind: 'belongs-to'}]->(job)
WHERE round.date >= $today
WITH task, job, required, p, feedback, min(round.date) AS upcoming
RETURN task.key, job.key, required.title, [node IN nodes(p) | [node.key, node.title]], task.minutes, upcoming, feedback.key, task.practiced
`

export function decodePrepPaths(rows: unknown[][]): PrepPath[] {
  return rows.map(([task, job, requirement, path, minutes, date, round, practiced]) => ({
    taskId: String(task).slice(5), jobId: String(job).slice(4), requirement: String(requirement),
    route: (path as unknown[][]).map(([key, title]) => ({ key: String(key), title: String(title) })),
    minutes: Number(minutes), interview: date == null ? '' : String(date), practiced: practiced === true,
    feedbackRoundId: round == null ? undefined : String(round).slice(6),
  }))
}

function comparePaths(a: PrepPath, b: PrepPath) {
  // A path with an interview takes priority over a path with no scheduled round.
  return Number(!a.interview) - Number(!b.interview)
    || a.interview.localeCompare(b.interview)
    || Number(!a.feedbackRoundId) - Number(!b.feedbackRoundId)
    || a.route.length - b.route.length
    || a.requirement.localeCompare(b.requirement)
}

export function choosePrep(paths: PrepPath[], budget: number): PrepPick | undefined {
  const groups = new Map<string, Map<string, PrepPath>>()
  for (const path of paths) {
    if (path.practiced || path.minutes > budget) continue
    let byJob = groups.get(path.taskId)
    if (!byJob) {
      byJob = new Map()
      groups.set(path.taskId, byJob)
    }
    const existing = byJob.get(path.jobId)
    if (!existing || comparePaths(path, existing) < 0) byJob.set(path.jobId, path)
  }
  const picks = [...groups].map(([taskId, byJob]) => {
    const ranked = [...byJob.values()].sort(comparePaths)
    // Shared requirements can make a feedback drill useful for other jobs.
    // Its priority still comes from the interview that requested the follow-up.
    const lead = ranked.find(path => path.feedbackRoundId) ?? ranked[0]
    const paths = [lead, ...ranked.filter(path => path !== lead)]
    return { taskId, minutes: paths[0].minutes, paths }
  })
  return picks.sort((a, b) => Number(!a.paths[0].interview) - Number(!b.paths[0].interview)
    || a.paths[0].interview.localeCompare(b.paths[0].interview)
    || Number(!a.paths[0].feedbackRoundId) - Number(!b.paths[0].feedbackRoundId)
    || b.paths.length - a.paths.length
    || a.paths[0].route.length - b.paths[0].route.length
    || a.minutes - b.minutes
    || a.taskId.localeCompare(b.taskId))[0]
}

export const prepFocus = (pick: PrepPick) => pick.paths[0]?.route.at(-1)?.key ?? profileKey
