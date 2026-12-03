import { Button } from '@ui-sdk/react/button'
import type { Snapshot } from './db'
import { isActiveJob, safeUrl, type Task } from './model'
import { card, muted, StatusPill, textAction } from './ui'

export function PrepProgress({ snapshot, nextTaskId, onEvidence }: {
  snapshot: Snapshot; nextTaskId?: string; onEvidence: (task: Task) => void
}) {
  const { value: workspace, graph, prepPaths } = snapshot
  const practiced = new Set(prepPaths.filter(path => path.practiced).map(path => path.taskId))
  const evidenceNeeded = workspace.tasks.filter(task => practiced.has(task.id))
  const shared = [...workspace.evidence].reverse().flatMap(sample => {
    const skill = graph.links.find(edge => edge.kind === 'demonstrates' && edge.from === 'evidence:' + sample.id)?.to
    if (!skill) return []
    const targets = new Set(graph.links.filter(edge => edge.kind === 'requires' && edge.to === skill).map(edge => edge.from))
    const jobs = workspace.jobs.filter(job => isActiveJob(job) && targets.has('job:' + job.id))
    return jobs.length > 1 ? [{ sample, skill, jobs }] : []
  })[0]
  if (!shared && !evidenceNeeded.length) return null

  const sharedJobs = new Set(shared?.jobs.map(job => job.id))
  const followups = new Map(prepPaths.filter(path => path.feedbackRoundId && path.route[0].key === shared?.skill &&
    sharedJobs.has(path.jobId) && path.taskId !== nextTaskId && !path.practiced).map(path => [path.taskId, path.jobId]))

  return <div className="grid gap-4">
    {!!evidenceNeeded.length && <section className={card + ' p-5 sm:p-6'} aria-labelledby="evidence-needed">
      <h2 id="evidence-needed" className="text-lg font-semibold">Evidence needed</h2>
      <ul className="mt-2 grid gap-2">
        {evidenceNeeded.map(task => <li key={task.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <div className="flex flex-wrap items-center gap-2"><span className="font-semibold">{task.title}</span><StatusPill status="Practice done" /></div>
          <Button className={textAction} onClick={() => onEvidence(task)}>Link work sample</Button>
        </li>)}
      </ul>
    </section>}
    {shared && <section className={card + ' p-5 sm:p-6'} aria-labelledby="shared-sample">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 id="shared-sample" className="text-lg font-semibold">Shared work sample</h2>
          <p className={'mt-1 ' + muted}>{shared.sample.title} · {shared.sample.skill}</p>
        </div>
        <a className={textAction} href={safeUrl(shared.sample.url)} target="_blank" rel="noreferrer">Open work sample</a>
      </div>
      <ul className="mt-3 grid gap-2 sm:grid-cols-2">
        {shared.jobs.map(job => <li key={job.id} className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg bg-stone-50 px-3 py-2 dark:bg-stone-800">
          <span className="text-sm font-semibold">{job.company}</span><StatusPill status="Requirement covered" />
        </li>)}
      </ul>
      {!!followups.size && <ul className="mt-3 grid gap-2">
        {workspace.tasks.filter(task => followups.has(task.id)).map(task => <li key={task.id} className="flex flex-wrap items-center gap-2 text-sm">
          <StatusPill status="Follow-up open" />
          <span>{shared.jobs.find(job => job.id === followups.get(task.id))?.company} · {task.title}</span>
        </li>)}
      </ul>}
    </section>}
  </div>
}
