import { useState } from 'react'
import { Button } from '@ui-sdk/react/button'
import { Tabs, TabsList, TabsPanel, TabsTab } from '@ui-sdk/react/tabs'
import { BriefcaseBusiness, CalendarDays, Check, Circle, CircleCheck, NotebookPen, Pencil, Plus } from 'lucide-react'
import type { Impact } from './graph'
import { isActiveJob, safeUrl, skillKey, type Entry, type Job, type Round, type Workspace } from './model'
import { card, Empty, muted, secondary, StatusPill, textAction } from './ui'
import { walkthroughDone, walkthroughLabels, walkthroughSteps, type WalkthroughStep } from './demo'

export function dateText(day: string, options: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }) {
  const date = new Date(day + 'T12:00:00Z')
  return Number.isNaN(+date) ? 'Date unset' : Intl.DateTimeFormat(undefined, { ...options, timeZone: 'UTC' }).format(date)
}

export const row = 'w-full rounded-lg text-left hover:bg-stone-100 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-900 dark:hover:bg-stone-800 dark:focus-visible:outline-blue-300'

type JobsProps = {
  workspace: Workspace; impact: Impact[]; onJob: (job: Job) => void; onSkill: (skill: string) => void
  onAddRound: (jobId: string) => void; onRound: (round: Round) => void
}
export function JobsScreen({ workspace, impact, onJob, onSkill, onAddRound, onRound }: JobsProps) {
  const [selected, setSelected] = useState('')
  const job = workspace.jobs.find(item => item.id === selected) ?? workspace.jobs.find(isActiveJob) ?? workspace.jobs[0]
  if (!job) return <Empty text="Add a job to start tracking your applications." />
  const posting = safeUrl(job.url)
  const jobImpact = impact.filter(item => item.jobId === job.id)
  const sampleCount = jobImpact.filter(item => item.evidence > 0).length
  const rounds = workspace.rounds.filter(round => round.jobId === job.id)

  return <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[16rem_minmax(0,1fr)] xl:gap-8">
    <section className={card + ' min-w-0 p-2.5'} aria-label="Application list">
      <ul className="grid max-h-56 gap-1 overflow-y-auto overscroll-contain lg:max-h-[70dvh]">
        {workspace.jobs.map(item => <li key={item.id}>
          <Button aria-label={'Select ' + item.title + ' at ' + item.company} aria-pressed={item.id === job.id}
            onClick={() => setSelected(item.id)}
            className={row + ' grid min-h-14 gap-0.5 px-3 py-2.5 aria-pressed:bg-blue-100 aria-pressed:text-blue-950 dark:aria-pressed:bg-blue-950 dark:aria-pressed:text-blue-100'}>
            <span className="wrap-break-word text-base font-semibold leading-tight">{item.title}</span>
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1"><span className="wrap-break-word text-sm text-stone-600 dark:text-stone-400">{item.company}</span><StatusPill status={item.status} /></span>
          </Button>
        </li>)}
      </ul>
    </section>
    <article className={card + ' min-w-0'}>
      <header className="flex flex-wrap items-start justify-between gap-4 p-5 sm:p-7">
        <div className="min-w-0">
          <p className={muted}>{job.company}</p>
          <h2 className="mt-1 wrap-break-word font-display text-2xl leading-tight font-semibold">{job.title}</h2>
          <div className="mt-2"><StatusPill status={job.status} /></div>
        </div>
        <div className="flex flex-wrap gap-2">
          {posting && <a className={textAction} href={posting} target="_blank" rel="noreferrer">Open posting</a>}
          <Button className={secondary} onClick={() => onJob(job)}><Pencil size={15} aria-hidden="true" /> Edit job</Button>
        </div>
      </header>
      {job.description && <details className="px-5 pb-4 sm:px-7">
        <summary className="min-h-11 cursor-pointer rounded-md py-3 text-sm font-semibold text-blue-900 focus-visible:outline-2 focus-visible:outline-blue-900 dark:text-blue-300 dark:focus-visible:outline-blue-300">Job description</summary>
        <p className="max-w-prose wrap-break-word whitespace-pre-wrap text-sm leading-relaxed">{job.description}</p>
      </details>}
      <section className="px-5 pb-6 pt-2 sm:px-7 sm:pb-8">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-lg font-semibold">Requirements</h3>
          <p className={muted}>Work samples · {sampleCount} of {job.requirements.length}</p>
        </div>
        {job.requirements.length ? <ul className="mt-3 grid gap-1 sm:grid-cols-2">
          {job.requirements.map(skill => {
            const evidence = jobImpact.find(item => skillKey(item.skill) === skillKey(skill))
            const status = evidence?.evidence ? 'Work sample' : evidence?.notes ? 'Skill note' : ''
            const Icon = evidence?.evidence ? CircleCheck : evidence?.notes ? NotebookPen : Circle
            return <li key={skill}><Button className={row + ' flex min-h-11 items-start gap-2.5 px-2 py-2 text-sm font-semibold'}
              aria-label={skill + ', ' + (status || 'No evidence')} onClick={() => onSkill(skill)}>
              <Icon size={17} aria-hidden="true" className={'mt-0.5 shrink-0 ' + (evidence?.evidence ? 'text-blue-900 dark:text-blue-300' : 'text-stone-500 dark:text-stone-400')} />
              <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1"><span className="wrap-break-word">{skill}</span>{status && <StatusPill status={status} />}</span>
            </Button></li>
          })}
        </ul> : <p className={'mt-3 ' + muted}>Add requirements in the job details.</p>}
      </section>
      <section className="px-5 pb-6 pt-2 sm:px-7 sm:pb-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-lg font-semibold">Interviews</h3>
          <Button className={textAction} onClick={() => onAddRound(job.id)}><Plus size={16} aria-hidden="true" /> Add round</Button>
        </div>
        {rounds.length ? <ul className="mt-2 grid gap-1">{rounds.map(round => <li key={round.id}><Button className={row + ' flex min-h-11 items-center gap-3 px-2 py-2 text-sm'} onClick={() => onRound(round)}>
          <CalendarDays className="shrink-0 text-stone-500 dark:text-stone-400" size={16} aria-hidden="true" />
          <span className="flex-1 wrap-break-word font-semibold">{round.title}</span>
          <span className="shrink-0 text-stone-600 dark:text-stone-400">{round.done ? <StatusPill status="Completed" /> : dateText(round.date)}</span>
        </Button></li>)}</ul> : <p className={muted}>No interviews scheduled.</p>}
      </section>
    </article>
  </div>
}

type ActivityProps = { workspace: Workspace; onEntry: (entry: Entry) => void; onRound: (round: Round) => void }
const tab = 'min-h-11 border-b-2 border-transparent px-1 text-base font-semibold text-stone-600 hover:text-stone-950 focus-visible:outline-2 focus-visible:outline-blue-900 aria-selected:border-blue-800 aria-selected:text-blue-950 dark:text-stone-400 dark:hover:text-stone-100 dark:focus-visible:outline-blue-300 dark:aria-selected:border-blue-400 dark:aria-selected:text-blue-200'
export function ActivityScreen({ workspace, onEntry, onRound }: ActivityProps) {
  const groups = new Map<string, Entry[]>()
  const log = [...workspace.entries].reverse().sort((a, b) => b.day.localeCompare(a.day))
  for (const entry of log) groups.set(entry.day, [...(groups.get(entry.day) ?? []), entry])
  const rounds = [...workspace.rounds].sort((a, b) => b.date.localeCompare(a.date))
  return <Tabs defaultValue="practice" className="max-w-4xl">
    <TabsList aria-label="Activity" className="flex gap-8">
      <TabsTab value="practice" className={tab}>Practice</TabsTab>
      <TabsTab value="interviews" className={tab}>Interviews</TabsTab>
    </TabsList>
    <TabsPanel value="practice" className="grid gap-6 pt-6">
      {groups.size ? [...groups].map(([day, records]) => <section key={day}>
        <h2 className="mb-2 px-1 text-sm font-semibold text-stone-600 dark:text-stone-400">{dateText(day, { weekday: 'short', month: 'short', day: 'numeric' })}</h2>
        <ul className={card + ' grid gap-1 p-2'}>{records.map(entry => <li key={entry.id}>
          <Button aria-label={'Edit practice entry: ' + entry.text} className={row + ' flex min-h-14 items-start gap-3 px-3 py-3'} onClick={() => onEntry(entry)}>
            <NotebookPen size={17} aria-hidden="true" className="mt-0.5 shrink-0 text-blue-900 dark:text-blue-300" />
            <span className="min-w-0 flex-1"><span className="line-clamp-2 wrap-break-word text-base leading-snug">{entry.text}</span>{entry.skill && <span className="mt-1 block text-sm text-stone-600 dark:text-stone-400">{entry.skill}</span>}</span>
            <Pencil size={15} aria-hidden="true" className="mt-0.5 shrink-0 text-stone-500 dark:text-stone-400" />
          </Button>
        </li>)}</ul>
      </section>) : <Empty text="Your practice log is empty." />}
    </TabsPanel>
    <TabsPanel value="interviews" className="pt-6">
      {rounds.length ? <ul className={card + ' grid gap-1 p-2'}>{rounds.map(round => <li key={round.id}>
        <Button className={row + ' flex min-h-14 items-start gap-3 px-3 py-3'} onClick={() => onRound(round)}>
          <CalendarDays size={17} aria-hidden="true" className="mt-0.5 shrink-0 text-blue-900 dark:text-blue-300" />
          <span className="min-w-0 flex-1"><span className="block wrap-break-word font-semibold">{round.title}</span><span className="text-sm text-stone-600 dark:text-stone-400">{workspace.jobs.find(job => job.id === round.jobId)?.company}</span></span>
          <span className="shrink-0 text-sm text-stone-600 dark:text-stone-400">{round.done ? <StatusPill status={round.feedback || round.reflection ? 'Debrief' : 'Completed'} /> : dateText(round.date)}</span>
        </Button>
      </li>)}</ul> : <Empty text="No interviews yet." />}
    </TabsPanel>
  </Tabs>
}

type SampleProps = { workspace: Workspace; busy: boolean; recommendation?: string; onStep: (step: WalkthroughStep) => void; onReset: () => void; onReload: () => void }
export function SampleControls({ workspace, busy, recommendation, onStep, onReset, onReload }: SampleProps) {
  if (!workspace.demo) return <Empty text="These controls are available in the sample workspace." />
  return <div className="grid max-w-3xl gap-5">
    <section className={card + ' p-5 sm:p-7'} aria-labelledby="sample-recommendation">
      <h2 id="sample-recommendation" className={muted}>Current recommendation</h2>
      <p role="status" className="mt-1 text-xl font-semibold">{recommendation ?? 'No matching drill'}</p>
    </section>
    <section className={card + ' p-5 sm:p-7'}>
      <h2 className="flex items-center gap-2 text-lg font-semibold"><BriefcaseBusiness size={17} aria-hidden="true" /> Sample checks</h2>
      <ol className="mt-3 grid gap-2">{walkthroughSteps.map((step, index) => <li key={step}>
        <Button className={secondary + ' w-full justify-start text-left'} disabled={busy || walkthroughDone(workspace, step) || (index > 0 && !walkthroughDone(workspace, walkthroughSteps[index - 1]))} onClick={() => onStep(step)}>
          {walkthroughDone(workspace, step) ? <Check size={16} aria-hidden="true" /> : null}{walkthroughLabels[step]}
        </Button>
      </li>)}</ol>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button className={textAction} disabled={busy || !walkthroughSteps.some(step => walkthroughDone(workspace, step))} onClick={onReset}>Reset demo checks</Button>
        <Button className={textAction} disabled={busy} onClick={onReload}>Reload sample workspace</Button>
      </div>
    </section>
  </div>
}
