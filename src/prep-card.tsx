import { Button } from '@ui-sdk/react/button'
import { GitBranch, Clock3 } from 'lucide-react'
import type { Workspace, Task } from './model'
import type { PrepPick } from './prep'
import { card, muted, primary, secondary, Select, textAction } from './ui'

type Props = {
  workspace: Workspace; pick?: PrepPick; task?: Task; budget: number
  onBudget: (minutes: number) => void; onOpen: () => void
  onComplete: () => void; busy: boolean; onEvidence: () => void; onGraph: (key: string) => void; starter?: string; onStarter: () => void
}

export function PrepCard({ workspace, pick, task, budget, onBudget, onOpen, onComplete, busy, onEvidence, onGraph, starter, onStarter }: Props) {
  const firstJob = workspace.jobs.find(job => job.id === pick?.paths[0]?.jobId)
  return <section aria-labelledby="next-drill-heading" className={card + ' p-5 sm:p-7'}>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 id="next-drill-heading" className="font-display text-lg font-bold">Prepare next</h2>
      <label className="flex items-center gap-2 text-sm font-semibold text-stone-700 dark:text-stone-200">
        <Clock3 size={16} aria-hidden="true" /><span className="sr-only">Time available</span>
        <Select className="min-h-11 rounded-md border border-stone-500 bg-white px-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-blue-800 dark:bg-stone-900 dark:focus-visible:outline-blue-300" value={budget} onChange={event => onBudget(Number(event.target.value))}>{[10, 15, 25, 45, 60].map(minutes => <option key={minutes} value={minutes}>{minutes} min available</option>)}</Select>
      </label>
    </div>
    <div className="mt-5" aria-live="polite">
      {pick && task ? <>
        <h3 className="font-display text-2xl font-bold tracking-tight">{task.title}</h3>
        <p className={'mt-2 ' + muted}>{task.minutes} min · Helps {pick.paths.length} active {pick.paths.length === 1 ? 'job' : 'jobs'}{pick.paths[0].interview && firstJob ? ' · Interview at ' + firstJob.company : ''}</p>
        {task.detail && <p className="mt-3 max-w-prose text-base leading-relaxed text-stone-800 dark:text-stone-200">{task.detail}</p>}
        <div className="mt-5 flex flex-wrap gap-2">
          <Button className={primary} disabled={busy} onClick={onComplete}>Mark done</Button>
          <Button className={secondary} onClick={onEvidence}>Link work sample</Button>
          <Button className={textAction} onClick={onOpen}>View task</Button>
        </div>
        <details className="mt-3">
          <summary className="min-h-11 cursor-pointer rounded-md py-3 text-sm font-semibold text-blue-900 focus-visible:outline-2 focus-visible:outline-blue-900 dark:text-blue-300 dark:focus-visible:outline-blue-300">Why this drill?</summary>
          <ul className="grid gap-2">{pick.paths.map(path => {
            const job = workspace.jobs.find(item => item.id === path.jobId)
            const source = workspace.rounds.find(round => round.id === path.feedbackRoundId)
            const prerequisites = path.route.slice(1).reverse()
            return <li key={path.jobId} className="rounded-lg bg-stone-50 px-3 py-2 text-sm dark:bg-stone-800">
              <strong>{job?.company} · {job?.title}</strong>
              {path.interview && <span className="ml-1 text-stone-600 dark:text-stone-400">· {path.interview}</span>}
              <p className="mt-1 text-stone-700 dark:text-stone-300">{prerequisites.length ? 'Practice ' + prerequisites.map(node => node.title).join(' → ') + ' to prepare for ' : 'Direct requirement: '}{path.requirement}</p>
              {source && <blockquote className="mt-2">
                <p className="font-semibold">{source.title} feedback</p>
                <p className="mt-0.5 whitespace-pre-wrap text-stone-700 dark:text-stone-300">{source.feedback || source.reflection}</p>
              </blockquote>}
              <Button className="mt-1 inline-flex min-h-9 items-center gap-1.5 rounded-md text-sm font-bold text-blue-900 hover:underline focus-visible:outline-2 dark:text-blue-300" onClick={() => onGraph(path.route[0].key)}><GitBranch size={15} aria-hidden="true" /> View connections</Button>
            </li>
          })}</ul>
        </details>
      </> : <>
        <p className={muted}>{workspace.jobs.length ? 'No open drill fits this time window and an uncovered requirement.' : 'Add a job and a prep task to get a recommendation.'}</p>
        {starter && <Button className={secondary + ' mt-3'} onClick={onStarter}>Plan a drill for {starter}</Button>}
      </>}
    </div>
  </section>
}
