import Ajv from 'ajv'

export type Profile = { name: string; role: string; skills: string[]; zone: string }
export type Job = { id: string; title: string; company: string; url: string; description: string; status: string; requirements: string[]; sources?: { name: string; quote: string }[] }
export type Task = { id: string; title: string; detail: string; skill: string; minutes: number; done: boolean; source: string; showToday?: boolean }
export type Entry = { id: string; text: string; day: string; skill: string }
export type Round = { id: string; jobId: string; title: string; date: string; feedback: string; reflection: string; done: boolean }
export type Evidence = { id: string; title: string; skill: string; url: string; confirmed?: boolean; taskId?: string }
export type SkillDependency = { skill: string; prerequisite: string }
export type Workspace = { version: 1; profile: Profile; jobs: Job[]; tasks: Task[]; entries: Entry[]; rounds: Round[]; evidence: Evidence[]; lastBackup: string; demo: boolean; needsSetup?: boolean; dependencies?: SkillDependency[] }

export const uid = () => crypto.randomUUID()
export const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone
export function dayAt(date = new Date(), timeZone = zone()) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date)
  return ['year', 'month', 'day'].map(type => parts.find(p => p.type === type)?.value).join('-')
}
export function shiftDay(day: string, offset: number) {
  const date = new Date(day + 'T12:00:00Z')
  date.setUTCDate(date.getUTCDate() + offset)
  return date.toISOString().slice(0, 10)
}
export function streak(days: string[], today: string) {
  let last = '', run = 0, best = 0
  for (const day of [...new Set(days)].filter(day => day <= today).sort()) {
    run = last && day <= shiftDay(last, 2) ? run + 1 : 1
    last = day
    best = Math.max(best, run)
  }
  return { current: last && today <= shiftDay(last, 2) ? run : 0, best }
}

export const coreSkills = [
  { name: 'SQL fundamentals', starts: [] as string[], description: 'Write a clear query, check the result, and explain your choices.' },
  { name: 'Window functions', starts: ['SQL fundamentals'], description: 'Rank and compare rows while keeping the underlying detail.' },
  { name: 'Data storytelling', starts: [], description: 'Turn an analysis into a decision someone can act on.' },
  { name: 'Experiment design', starts: ['SQL fundamentals'], description: 'Define a metric, identify bias, and design a sound comparison.' },
  { name: 'Behavioral interviews', starts: [], description: 'Describe your impact with a specific example and outcome.' },
]

export function fresh(demo = true, today = dayAt()): Workspace {
  return {
    version: 1, demo, lastBackup: '',
    profile: { name: demo ? 'Alex Morgan' : '', role: demo ? 'Data analyst' : '', skills: demo ? ['SQL fundamentals', 'Data storytelling'] : [], zone: zone() },
    jobs: demo ? [
      { id: 'job-northstar', title: 'Product Data Analyst', company: 'Northstar', url: '', description: 'Use SQL and window functions to build product metrics. Experience with experiment design and communicating insights to product teams.', status: 'Interviewing', requirements: ['Window functions', 'Experiment design', 'Data storytelling'] },
      { id: 'job-form', title: 'Business Intelligence Analyst', company: 'Form & Field', url: '', description: 'Query warehouse data, use window functions, and present trends.', status: 'Interviewing', requirements: ['SQL fundamentals', 'Window functions', 'Data storytelling'] },
      { id: 'job-closed', title: 'Growth Analyst', company: 'Canopy', url: '', description: 'Design and evaluate experiments.', status: 'Closed', requirements: ['Experiment design'] },
    ] : [],
    tasks: demo ? [
      { id: 'followup:round-screen', title: 'Explain a window function out loud', detail: 'Use one query to explain what PARTITION BY changes and why you chose it.', skill: 'Window functions', minutes: 15, done: false, source: 'Northstar technical screen' },
      { id: 'followup:round-form-screen', title: 'Compare two window frames', detail: 'Use the same ordering to compare a running total with a trailing three-row total.', skill: 'Window functions', minutes: 15, done: false, source: 'Form & Field SQL screen' },
      { id: 'task-experiment', title: 'Sketch the metrics for an A/B test', detail: 'Pick a primary metric, a guardrail, and one reason the result could be misleading.', skill: 'Experiment design', minutes: 15, done: false, source: 'Northstar job requirements' },
      { id: 'task-story', title: 'Prepare an example of influencing a decision', detail: 'Write down the decision, what you found, and the outcome.', skill: 'Data storytelling', minutes: 10, done: true, source: 'Portfolio review' },
    ] : [],
    entries: demo ? [
      { id: 'entry-1', text: 'Practiced two window-function questions. I can write the query but need to explain PARTITION BY more clearly.', day: shiftDay(today, -1), skill: 'Window functions' },
      { id: 'entry-2', text: 'Prepared a story about a dashboard that changed how the team reviewed retention.', day: shiftDay(today, -2), skill: 'Data storytelling' },
      { id: 'entry-3', text: 'Reviewed joins and checked the results against a small sample.', day: shiftDay(today, -3), skill: 'SQL fundamentals' },
    ] : [],
    rounds: demo ? [
      { id: 'round-1', jobId: 'job-northstar', title: 'Technical interview', date: shiftDay(today, 1), feedback: '', reflection: '', done: false },
      { id: 'round-screen', jobId: 'job-northstar', title: 'Technical screen', date: shiftDay(today, -1), feedback: 'The query worked. Practice explaining why you partition by customer before you discuss the result.', reflection: '', done: true },
      { id: 'round-form-final', jobId: 'job-form', title: 'Final interview', date: shiftDay(today, 3), feedback: '', reflection: '', done: false },
      { id: 'round-form-screen', jobId: 'job-form', title: 'SQL screen', date: shiftDay(today, -2), feedback: 'Your totals were right. Explain when to use a running frame and when to use a three-row frame.', reflection: '', done: true },
    ] : [],
    evidence: demo ? [{ id: 'proof-1', title: 'Retention dashboard walkthrough', skill: 'Data storytelling', url: '' }] : [],
  }
}

export const object = (properties: Record<string, object>) => ({ type: 'object', additionalProperties: false, properties, required: Object.keys(properties) })
export const string = { type: 'string' }
export const list = (items: object) => ({ type: 'array', items })
const bool = { type: 'boolean' }
const jobFields = object({ id: string, title: string, company: string, url: string, description: string, status: string, requirements: list(string), sources: list(object({ name: string, quote: string })) })
jobFields.required = jobFields.required.filter(key => key !== 'sources')
const taskFields = object({ id: string, title: string, detail: string, skill: string, minutes: { type: 'integer', minimum: 1, maximum: 600 }, done: bool, source: string, showToday: bool })
taskFields.required = taskFields.required.filter(key => key !== 'showToday')
const evidenceFields = object({ id: string, title: string, skill: string, url: string, confirmed: bool, taskId: string })
evidenceFields.required = evidenceFields.required.filter(key => !['confirmed', 'taskId'].includes(key))
const backupSchema = object({
  version: { const: 1 }, demo: bool, needsSetup: bool, lastBackup: string,
  profile: object({ name: string, role: string, skills: list(string), zone: string }),
  jobs: list(jobFields),
  tasks: list(taskFields),
  entries: list(object({ id: string, text: string, day: { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$' }, skill: string })),
  rounds: list(object({ id: string, jobId: string, title: string, date: string, feedback: string, reflection: string, done: bool })),
  evidence: list(evidenceFields),
  dependencies: list(object({ skill: string, prerequisite: string })),
})
backupSchema.required = backupSchema.required.filter(key => !['dependencies', 'needsSetup'].includes(key))
export const ajv = new Ajv()
const isBackup = ajv.compile<Workspace>(backupSchema)
const workspaceJsonCodeUnitLimit = 2_000_000
const maxUtf8BytesPerCodeUnit = 3

export function readBackup(raw: string) {
  if (raw.length > workspaceJsonCodeUnitLimit) throw new Error('This backup is too large.')
  return validateBackup(JSON.parse(raw))
}

export function createBackupFile(workspace: Workspace, exportedOn: string) {
  const datedBackup = JSON.stringify({ ...workspace, lastBackup: exportedOn })
  const contents = datedBackup.length <= workspaceJsonCodeUnitLimit ? datedBackup : JSON.stringify(workspace)
  return new Blob([contents], { type: 'application/json' })
}

export async function readBackupFile(file: Blob) {
  if (file.size > workspaceJsonCodeUnitLimit * maxUtf8BytesPerCodeUnit) throw new Error('This backup is too large.')
  const raw = await file.text()
  const data: unknown = JSON.parse(raw)
  if (raw.length > workspaceJsonCodeUnitLimit && JSON.stringify(data).length > workspaceJsonCodeUnitLimit) {
    throw new Error('This backup is too large.')
  }
  return validateBackup(data)
}

function validateBackup(data: unknown) {
  if (!isBackup(data)) throw new Error('This file is not a supported Next Round backup.')
  dayAt(new Date(), data.profile.zone)
  const jobs = new Set(data.jobs.map(job => job.id))
  for (const group of [data.jobs, data.tasks, data.entries, data.rounds, data.evidence]) {
    if (new Set(group.map(item => item.id)).size !== group.length) throw new Error('The backup contains duplicate records.')
  }
  if (data.rounds.some(r => !jobs.has(r.jobId))) throw new Error('The backup contains a round without a job.')
  if (data.entries.some(e => !Number.isFinite(Date.parse(e.day)) || shiftDay(e.day, 0) !== e.day)) throw new Error('The backup contains an invalid activity date.')
  if (data.dependencies && dependencyCycle(data.dependencies)) throw new Error('Skill prerequisites cannot form a cycle.')
  return data
}
export function safeUrl(value: string) {
  try { const url = new URL(value); return ['https:', 'http:'].includes(url.protocol) ? url.href : '' }
  catch { return '' }
}
export const skillKey = (value: string) => value.trim().toLowerCase()
export function uniqueSkills(values: string[]) {
  const result = new Map<string, string>()
  for (const value of values) {
    const key = skillKey(value)
    if (key && !result.has(key)) result.set(key, value.trim())
  }
  return [...result.values()]
}
export function skillNames(data: Workspace) {
  return uniqueSkills([...(data.demo ? coreSkills.map(s => s.name) : []), ...data.profile.skills, ...data.jobs.flatMap(j => j.requirements), ...data.tasks.map(t => t.skill), ...data.entries.map(e => e.skill), ...data.evidence.map(e => e.skill), ...(data.dependencies ?? []).flatMap(edge => [edge.skill, edge.prerequisite])])
}

export function skillDependencies(data: Workspace): SkillDependency[] {
  if (data.dependencies) return data.dependencies
  const available = new Set(skillNames(data).map(skillKey))
  return coreSkills.flatMap(skill => skill.starts
    .filter(pre => available.has(skillKey(skill.name)) && available.has(skillKey(pre)))
    .map(prerequisite => ({ skill: skill.name, prerequisite })))
}

export function dependencyCycle(edges: SkillDependency[]) {
  const next = new Map<string, string[]>()
  for (const { skill, prerequisite } of edges) {
    const start = skillKey(skill), end = skillKey(prerequisite)
    if (!start || !end) return true
    next.set(start, [...(next.get(start) ?? []), end])
  }
  const visiting = new Set<string>()
  const visited = new Set<string>()
  function visit(key: string): boolean {
    if (visiting.has(key)) return true
    if (visited.has(key)) return false
    visiting.add(key)
    if (next.get(key)?.some(visit)) return true
    visiting.delete(key)
    visited.add(key)
    return false
  }
  return [...next.keys()].some(visit)
}

export type RemovableRecord = { kind: 'job' | 'entry' | 'evidence'; id: string; title: string }

export function removeRecord(data: Workspace, record: RemovableRecord): Workspace {
  switch (record.kind) {
    case 'job': return { ...data, jobs: data.jobs.filter(item => item.id !== record.id), rounds: data.rounds.filter(item => item.jobId !== record.id) }
    case 'entry': return { ...data, entries: data.entries.filter(item => item.id !== record.id) }
    case 'evidence': return { ...data, evidence: data.evidence.filter(item => item.id !== record.id) }
  }
}

export const isActiveJob = (job: Job) => ['Saved', 'Applied', 'Interviewing'].includes(job.status)

export function mergeSkills(data: Workspace, source: string, destination: string): Workspace {
  const from = skillKey(source), to = skillKey(destination)
  if (!from || !to || from === to) return data
  const replaceSkill = (name: string) => skillKey(name) === from ? destination : name
  const dependencies = new Map<string, SkillDependency>()
  for (const edge of skillDependencies(data)) {
    const skill = replaceSkill(edge.skill), prerequisite = replaceSkill(edge.prerequisite)
    if (skillKey(skill) !== skillKey(prerequisite)) dependencies.set(JSON.stringify([skillKey(skill), skillKey(prerequisite)]), { skill, prerequisite })
  }
  const edges = [...dependencies.values()]
  if (dependencyCycle(edges)) throw new Error('These skills cannot be merged because the prerequisites would form a cycle.')
  return {
    ...data, dependencies: edges,
    profile: { ...data.profile, skills: uniqueSkills(data.profile.skills.map(replaceSkill)) },
    jobs: data.jobs.map(job => ({ ...job, requirements: uniqueSkills(job.requirements.map(replaceSkill)), sources: job.sources?.map(source => ({ ...source, name: replaceSkill(source.name) })) })),
    tasks: data.tasks.map(task => ({ ...task, skill: replaceSkill(task.skill) })),
    entries: data.entries.map(entry => ({ ...entry, skill: replaceSkill(entry.skill) })),
    evidence: data.evidence.map(item => ({ ...item, skill: replaceSkill(item.skill) })),
  }
}
