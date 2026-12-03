import { Button } from '@ui-sdk/react/button'
import { GitBranch, Clock3, Pencil } from 'lucide-react'
import type { Workspace, Task } from './model'
import type { PrepPick } from './prep'
import { card, muted, primary, secondary, Select, textAction } from './ui'

type Props = {
  workspace: Workspace; pick?: PrepPick; task?: Task; budget: number; hasOpenDrill: boolean
  onBudget: (minutes: number) => void; onOpen: () => void
  onComplete: () => void; busy: boolean; onEvidence: () => void; onGraph: (key: string) => void; starter?: string; onStarter: () => void
}

export function PrepCard({ workspace, pick, task, budget, hasOpenDrill, onBudget, onOpen, onComplete, busy, onEvidence, onGraph, starter, onStarter }: Props) {
  return <section aria-labelledby="next-drill-heading" className={card + ' p-5 sm:p-7'}>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 id="next-drill-heading" className="font-display text-lg font-bold">Prepare next</h2>
      <label className="flex items-center gap-2 text-sm font-semibold text-stone-700 dark:text-stone-200">
        <Clock3 size={16} aria-hidden="true" /><span className="sr-only">Time available</span>
        <Select className="min-h-11 rounded-md border border-stone-500 bg-white px-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-blue-800 dark:bg-stone-900 dark:focus-visible:outline-blue-300" value={budget} onChange={event => onBudget(Number(event.target.value))}>{[10, 15, 25, 45, 60].map(minutes => <option key={minutes} value={minutes}>{minutes} min</option>)}</Select>
      </label>
    </div>
    <div className="mt-5" aria-live="polite">
      {pick && task ? <>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="wrap-break-word font-display text-2xl font-bold tracking-tight">{task.title}</h3>
            <p className={'mt-1 ' + muted}>{task.minutes} min · {pick.paths.length} {pick.paths.length === 1 ? 'job' : 'jobs'}</p>
          </div>
          <Button className={textAction + ' min-w-11 shrink-0 justify-center'} aria-label="Edit drill" title="Edit drill" onClick={onOpen}><Pencil size={17} aria-hidden="true" /></Button>
        </div>
        {task.detail && <p className="mt-3 max-w-prose text-base leading-relaxed text-stone-800 dark:text-stone-200">{task.detail}</p>}
        <div className="mt-5 flex flex-wrap gap-2">
          <Button className={primary} disabled={busy} onClick={onComplete}>Mark done</Button>
          <Button className={textAction} onClick={onEvidence}>Link work sample</Button>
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
              <p className="mt-1 text-stone-700 dark:text-stone-300">{[...prerequisites.map(node => node.title), path.requirement].join(' → ')}</p>
              {source && <blockquote className="mt-2">
                <p className="font-semibold">{source.title} feedback</p>
                <p className="mt-0.5 whitespace-pre-wrap text-stone-700 dark:text-stone-300">{source.feedback || source.reflection}</p>
              </blockquote>}
            </li>
          })}</ul>
          <Button className={textAction + ' mt-1'} onClick={() => onGraph('task:' + task.id)}><GitBranch size={15} aria-hidden="true" /> View connections</Button>
        </details>
      </> : <>
        <p className={muted}>{hasOpenDrill ? 'No drill fits this time.' : workspace.jobs.length ? 'No matching drills.' : 'Add a job to get started.'}</p>
        {starter && <Button className={secondary + ' mt-3'} onClick={onStarter}>Practice {starter}</Button>}
      </>}
    </div>
  </section>
}
