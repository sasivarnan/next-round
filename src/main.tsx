import React, { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { createHashHistory, createRootRoute, createRoute, createRouter, Link, RouterProvider, useNavigate, useRouterState } from '@tanstack/react-router'
import { Button } from '@ui-sdk/react/button'
import { Dialog as NavDialog, DialogBackdrop, DialogClose, DialogContent, DialogTitle, DialogTrigger } from '@ui-sdk/react/dialog'
import { Activity, ArrowDownToLine, BriefcaseBusiness, CalendarDays, Check, CircleHelp, Flame, GitBranch, House, Layers3, LockKeyhole, Menu, Plus, Settings2, X } from 'lucide-react'
import '@fontsource-variable/google-sans'
import './index.css'
import { connect, type Snapshot } from './db'
import { dayAt, fresh, isActiveJob, readBackup, removeRecord, safeUrl, shiftDay, skillKey, streak, uid, type Entry, type Evidence, type Job, type RemovableRecord, type Round, type Task, type Workspace } from './model'
import { CheckinForm, EvidenceForm, JobForm, matchingSkill, ProfileForm, RoundForm, TaskForm } from './forms'
import { card, Dialog, muted, primary, secondary, StatusPill, textAction } from './ui'
import { PeerTransfer } from './peer'
import { DependencyForm, MergeSkillForm } from './skill-tree'
import { profileKey, type GraphNode } from './graph'
import { useWelcomeTour } from './tour'
import { ThemeToggle } from './theme'
import { choosePrep } from './prep'
import { PrepCard } from './prep-card'
import { PrepProgress } from './prep-progress'
import { applyWalkthrough, resetWalkthrough } from './demo'
import { ActivityScreen, dateText, JobsScreen, row, SampleControls } from './workspace-screens'

const WorkspaceMap = lazy(() => import('./workspace-graph').then(module => ({ default: module.WorkspaceMap })))

const pages = [
  { id: 'today', path: '/', label: 'Today', icon: House },
  { id: 'jobs', path: '/jobs', label: 'Target jobs', icon: BriefcaseBusiness },
  { id: 'skills', path: '/skills', label: 'Graph', icon: GitBranch },
  { id: 'activity', path: '/activity', label: 'Activity', icon: Activity },
  { id: 'settings', path: '/settings', label: 'Settings', icon: Settings2 },
] as const
const routes = [...pages, { id: 'demo', path: '/demo-controls', label: 'Sample controls' }] as const
type Page = typeof routes[number]['id']
type Modal = { type: 'checkin' | 'job' | 'task' | 'round' | 'evidence' | 'restore' | 'reset' | 'reset-sample' | 'dependencies' | 'remove' | 'merge'; draftTask?: Task; suggestedTask?: string; entry?: Entry; evidence?: Evidence; removal?: RemovableRecord; job?: Job; task?: Task; round?: Round; target?: string; skill?: string; backup?: Workspace }
const titles: Record<Page, string> = { today: 'Today', jobs: 'Target jobs', skills: 'Workspace graph', activity: 'Activity', settings: 'Settings', demo: 'Sample controls' }
function replace<T extends {id: string}>(list: T[], item: T) {
  return list.some(previous => previous.id === item.id) ? list.map(previous => previous.id === item.id ? item : previous) : [...list, item]
}

function App() {
  const [snapshot, setSnapshot] = useState<Snapshot>()
  const pathname = useRouterState({ select: state => state.location.pathname })
  const page = routes.find(item => item.path === pathname)?.id ?? 'today'
  const navigate = useNavigate()
  const [modal, setModal] = useState<Modal>()
  const [menu, setMenu] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [showDone, setShowDone] = useState(false)
  const [budget, setBudget] = useState(25)
  const [graphFocus, setGraphFocus] = useState(profileKey)
  const [tourRequest, setTourRequest] = useState(0)
  useWelcomeTour(Boolean(snapshot && !snapshot.value.needsSetup) && page === 'today' && !menu && !modal, tourRequest)
  const client = useRef<ReturnType<typeof connect> | undefined>(undefined)
  const inFlight = useRef(false)
  const fileInput = useRef<HTMLInputElement>(null)
  useEffect(() => {
    const db = connect()
    client.current = db
    let active = true
    db.request({ op: 'load' }).then(value => { if (active) setSnapshot(value) }, err => { if (active) setError(err.message) })
    return () => { active = false; db.close() }
  }, [])
  useEffect(() => {
    if (!notice) return
    const id = setTimeout(() => setNotice(''), 4200)
    return () => clearTimeout(id)
  }, [notice])
  useEffect(() => {
    if (!menu) return
    const desktop = matchMedia('(min-width: 64rem)')
    const closeOnDesktop = () => { if (desktop.matches) setMenu(false) }
    closeOnDesktop()
    desktop.addEventListener('change', closeOnDesktop)
    return () => desktop.removeEventListener('change', closeOnDesktop)
  }, [menu])
  function nav(destination: Page) {
    setMenu(false)
    const target = routes.find(item => item.id === destination)!
    void navigate({ to: target.path })
  }
  async function update(transform: (ws: Workspace) => Workspace, message: string, close = true, onSaved?: () => void) {
    if (!snapshot || !client.current || inFlight.current) return
    inFlight.current = true; setBusy(true); setError('')
    try {
      const saved = await client.current.request({ op: 'save', data: transform(snapshot.value), expectedRevision: snapshot.revision })
      setSnapshot(saved); setNotice(message)
      if (close) setModal(undefined)
      onSaved?.()
    } catch (err) { setError(err instanceof Error ? err.message : String(err)) }
    finally { inFlight.current = false; setBusy(false) }
  }
  if (!snapshot) return <div className="grid min-h-dvh place-items-center bg-stone-50 dark:bg-stone-950 p-6 text-stone-900 dark:text-stone-100"><div className={card + ' grid max-w-lg gap-4 p-7'}><Brand /><p className={muted}>{error || 'Opening your local workspace…'}</p>{error && <button className={primary} onClick={() => location.reload()}>Retry</button>}</div></div>
  const data = snapshot.value
  const today = dayAt(new Date(), data.profile.zone)
  const days = data.entries.map(entry => entry.day)
  const { current, best } = streak(days, today)
  const pending = data.tasks.filter(task => !task.done && task.showToday !== false)
  const later = data.tasks.filter(task => !task.done && task.showToday === false)
  const done = data.tasks.filter(task => task.done)
  const nextRound = data.rounds.filter(round => !round.done && round.date >= today && data.jobs.some(job => job.id === round.jobId && isActiveJob(job))).sort((a, b) => a.date.localeCompare(b.date))[0]
  const next = choosePrep(snapshot.prepPaths, budget)
  const nextTask = data.tasks.find(task => task.id === next?.taskId)
  const otherTasks = pending.filter(task => task.id !== nextTask?.id)
  const planJobs = [nextRound?.jobId, ...data.jobs.filter(isActiveJob).map(job => job.id)]
  const starter = planJobs.flatMap(jobId => snapshot.impact.filter(item => item.jobId === jobId && item.evidence === 0)).find(item =>
    !data.tasks.some(task => !task.done && matchingSkill(task.skill, item.skill))
  )?.skill
  const lastBackupDue = !data.lastBackup || data.lastBackup < shiftDay(today, -7)
  const closeModal = () => { if (!busy) { setModal(undefined); setError('') } }
  function exportFile() {
    const file = new Blob([JSON.stringify({ ...data, lastBackup: today }, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(file)
    const anchor = document.createElement('a')
    anchor.href = url; anchor.download = 'next-round-' + today + '.json'; anchor.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    void update(state => ({ ...state, lastBackup: today }), 'Backup downloaded.', false)
  }
  function openGraphRecord(record: GraphNode) {
    const id = record.key.slice(record.kind.length + 1)
    if (record.kind === 'profile') nav('settings')
    if (record.kind === 'job') setModal({ type: 'job', job: data.jobs.find(job => job.id === id) })
    if (record.kind === 'round') setModal({ type: 'round', round: data.rounds.find(round => round.id === id) })
    if (record.kind === 'task') setModal({ type: 'task', task: data.tasks.find(task => task.id === id) })
    if (record.kind === 'evidence') setModal({ type: 'evidence', evidence: data.evidence.find(evidence => evidence.id === id) })
    if (record.kind === 'entry') setModal({ type: 'checkin', entry: data.entries.find(entry => entry.id === id) })
  }
  const saveTask = (task: Task) => update(state => ({ ...state, tasks: replace(state.tasks, task) }), 'Task saved.')
  function toggleTask(task: Task) {
    const day = dayAt(new Date(), data.profile.zone)
    const entryId = 'complete:' + task.id
    void update(state => ({
      ...state,
      tasks: replace(state.tasks, { ...task, done: !task.done }),
      entries: task.done ? state.entries.filter(e => e.id !== entryId) : replace(state.entries, { id: entryId, text: 'Completed: ' + task.title, day, skill: task.skill }),
    }), task.done ? 'Task reopened.' : 'Task completed.', false)
  }

  if (data.needsSetup) {
    async function choose(demo: boolean) {
      await update(() => fresh(demo), demo ? 'Demo workspace opened.' : 'Workspace ready.', true, () => nav(demo ? 'today' : 'settings'))
    }
    return <main className="grid min-h-dvh place-items-center bg-stone-50 p-4 text-stone-950 dark:bg-stone-950 dark:text-stone-100">
      <section className={card + ' grid w-full max-w-lg gap-6 p-6 sm:p-8'}>
        <div className="flex items-center justify-between gap-3"><Brand /><ThemeToggle /></div>
        <div><h1 className="font-display text-3xl font-bold tracking-tight">Start your workspace</h1><p className={'mt-2 ' + muted}>Track your job search and prepare for your next interview.</p></div>
        {error && <p role="alert" className="text-sm text-red-900 dark:text-red-200">{error}</p>}
        <div className="flex flex-wrap gap-2">
          <Button disabled={busy} className={primary} onClick={() => choose(false)}>Start my workspace</Button>
          <Button disabled={busy} className={secondary} onClick={() => choose(true)}>Try the demo</Button>
        </div>
      </section>
    </main>
  }

  const removable: RemovableRecord | undefined = modal?.job ? { kind: 'job', id: modal.job.id, title: modal.job.title }
    : modal?.entry ? { kind: 'entry', id: modal.entry.id, title: modal.entry.text }
    : modal?.evidence ? { kind: 'evidence', id: modal.evidence.id, title: modal.evidence.title }
    : undefined

  const navigation = <>
    <nav aria-label="Workspace" className="grid gap-1">
      {pages.map(({ id, path, label, icon: Icon }) => <Link key={id} to={path} data-tour={id === 'skills' ? 'graph' : undefined} activeOptions={{ exact: true }} onClick={() => setMenu(false)}
        className="flex min-h-11 items-center gap-3 rounded-lg px-3 text-base font-semibold focus-visible:outline-2 focus-visible:outline-blue-800 dark:focus-visible:outline-blue-400"
        activeProps={{ className: 'bg-blue-100 text-blue-950 dark:bg-blue-950 dark:text-blue-200' }}
        inactiveProps={{ className: 'text-stone-600 hover:bg-stone-100 hover:text-stone-900 dark:text-stone-300 dark:hover:bg-stone-800 dark:hover:text-stone-50' }}>
        <Icon size={18} aria-hidden="true" />{label}
      </Link>)}
    </nav>
    <div className="mt-auto pt-6">
      <div className="mb-4 flex items-center gap-2 px-2 text-sm text-stone-600 dark:text-stone-400"><LockKeyhole size={15} aria-hidden="true" /> Stored on this device</div>

    </div>
  </>

  return <div className="min-h-dvh bg-stone-50 font-sans text-stone-950 dark:bg-stone-950 dark:text-stone-50 lg:pl-60">
    <aside className="fixed inset-y-0 left-0 z-20 hidden w-60 flex-col overflow-y-auto border-r border-stone-200 bg-white px-4 py-5 dark:border-stone-700 dark:bg-stone-900 lg:flex">
      <div className="pb-9 pl-2 pt-1"><Brand /></div>
      {navigation}
    </aside>
    <div className="min-w-0">
      <header className="sticky top-0 z-10 flex min-h-16 items-center justify-between gap-3 border-b border-stone-200 bg-white px-4 dark:border-stone-700 dark:bg-stone-900 sm:px-8 lg:px-10">
        <div className="flex items-center gap-3 text-sm font-semibold text-stone-600 dark:text-stone-400">
          <NavDialog open={menu} onOpenChange={setMenu}>
            <DialogTrigger id="tour-menu" aria-label="Open navigation" className="grid size-11 place-items-center rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800 lg:hidden"><Menu size={22} /></DialogTrigger>
            <DialogBackdrop className="fixed inset-0 z-40 bg-stone-950/60 lg:hidden" />
            <DialogContent className="fixed inset-y-0 left-0 z-50 flex w-60 flex-col overflow-y-auto border-r border-stone-200 bg-white px-4 py-5 text-stone-950 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-50 lg:hidden">
              <DialogTitle className="sr-only">Workspace navigation</DialogTitle>
              <div className="flex items-center justify-between pb-9 pl-2 pt-1"><Brand /><DialogClose aria-label="Close navigation" className="grid size-9 place-items-center rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800"><X size={19} /></DialogClose></div>
              {navigation}
            </DialogContent>
          </NavDialog>
          <div className="lg:hidden"><Brand compact /></div>{data.demo && <span className="hidden sm:inline"><StatusPill status="Sample workspace" /></span>}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button aria-label="Replay tour" title="Replay tour" className={textAction + ' size-11 justify-center !p-0'} onClick={() => { nav('today'); setTourRequest(value => value + 1) }}><CircleHelp size={17} /></Button>
          <ThemeToggle />
          <Button id="tour-log" aria-label="Log practice" title="Log practice" onClick={() => setModal({ type: 'checkin' })} className={primary + ' min-w-11 max-sm:px-0'}><Plus size={18} aria-hidden="true" /><span className="hidden sm:inline">Log practice</span></Button>
        </div>
      </header>
      <main className="mx-auto max-w-screen-2xl px-5 pb-20 pt-8 sm:px-8 sm:pt-10 lg:px-12 xl:px-14">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4 sm:mb-10">
          <div><h1 className="font-display text-4xl font-semibold tracking-tight sm:text-5xl">{titles[page]}</h1>{page === 'today' && <p className="mt-2 text-base text-stone-600 dark:text-stone-400">{dateText(today, { weekday: 'long', month: 'long', day: 'numeric' })}</p>}</div>
          {page === 'jobs' && <Button onClick={() => setModal({ type: 'job' })} className={primary}><Plus size={17} /> Add job</Button>}
          {page === 'demo' && <Link to="/settings" className={textAction}>Back to settings</Link>}
        </div>
        {error && !modal && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-900 dark:bg-red-950 dark:text-red-200">{error}</p>}
        {page === 'today' && <div className="grid items-start gap-8 xl:grid-cols-[minmax(0,1fr)_18rem] xl:gap-12">
          <div className="grid min-w-0 gap-9">
            <PrepCard workspace={data} pick={next} task={nextTask} budget={budget} onBudget={setBudget}
              onOpen={() => setModal({ type: 'task', task: nextTask })}
              onComplete={() => { if (nextTask) toggleTask(nextTask) }} busy={busy}
              onEvidence={() => setModal({ type: 'evidence', skill: nextTask?.skill, suggestedTask: nextTask?.id })}
              onGraph={key => { setGraphFocus(key); nav('skills') }} starter={starter}
              onStarter={() => { if (starter) setModal({ type: 'task', draftTask: {
                id: uid(), title: 'Practice ' + starter, skill: starter, minutes: 15, done: false, source: 'Open job requirement',
                detail: 'Work through one concrete example. Save the result and explain the decision you made.',
              } }) }} />
            <PrepProgress snapshot={snapshot} nextTaskId={nextTask?.id}
              onEvidence={task => setModal({ type: 'evidence', skill: task.skill, suggestedTask: task.id })} />
            <section id="tour-prep" className="min-w-0">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-2xl font-semibold tracking-tight">Prep tasks</h2>
                <Button className={textAction} onClick={() => setModal({ type: 'task' })}><Plus size={17} aria-hidden="true" /> Add task</Button>
              </div>
              <div className={card + ' grid gap-0.5 p-2 sm:p-3'}>
                {otherTasks.map(task => <TaskRow key={task.id} task={task} busy={busy} onToggle={() => toggleTask(task)} onEdit={() => setModal({ type: 'task', task })} />)}
                {!otherTasks.length && <p className={'p-3 ' + muted}>No other tasks planned for today.</p>}
                {!!later.length && <details>
                  <summary className="cursor-pointer rounded-md px-3 py-3 text-sm font-semibold text-stone-700 dark:text-stone-300">Later ({later.length})</summary>
                  {later.map(task => <TaskRow key={task.id} task={task} busy={busy} onToggle={() => toggleTask(task)} onEdit={() => setModal({ type: 'task', task })} />)}
                </details>}
                {!!done.length && <div><button aria-expanded={showDone} className={row + ' min-h-11 px-3 text-sm font-semibold text-stone-600 dark:text-stone-400'} onClick={() => setShowDone(x => !x)}>{showDone ? 'Hide completed' : 'Completed'} ({done.length})</button></div>}
                {showDone && done.map(task => <TaskRow key={task.id} task={task} busy={busy} onToggle={() => toggleTask(task)} onEdit={() => setModal({ type: 'task', task })} />)}
              </div>
            </section>
          </div>
          <aside className="grid gap-5 sm:grid-cols-2 xl:grid-cols-1" aria-label="Upcoming and practice">
            <section className={card + ' p-5 sm:p-6'}>
              <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-display text-lg font-semibold">Next interview</h2>{nextRound && <StatusPill status={nextRound.date === today ? 'Today' : 'Upcoming'} />}</div>
              {nextRound ? <button className={row + ' mt-2 grid min-h-11 gap-1 px-2 py-2'} onClick={() => setModal({ type: 'round', round: nextRound })}>
                <span className="flex items-center gap-2"><CalendarDays size={16} aria-hidden="true" className="shrink-0 text-blue-900 dark:text-blue-300" /><span className="wrap-break-word font-semibold">{nextRound.title}</span></span>
                <span className="text-sm text-stone-600 dark:text-stone-400">{[data.jobs.find(job => job.id === nextRound.jobId)?.company, dateText(nextRound.date)].filter(Boolean).join(' · ')}</span>
              </button> : <Button className={textAction + ' mt-1'} onClick={() => data.jobs.length ? setModal({ type: 'round' }) : setModal({ type: 'job' })}><Plus size={16} aria-hidden="true" /> {data.jobs.length ? 'Add interview' : 'Add a job'}</Button>}
            </section>
            <section className={card + ' p-5 sm:p-6'}>
              <div className="flex items-center justify-between gap-3"><h2 className="font-display text-lg font-semibold">Practice streak</h2><Flame size={18} aria-hidden="true" className="text-blue-900 dark:text-blue-300" /></div>
              <p className="mt-1 flex items-baseline gap-2"><strong className="font-display text-3xl font-semibold tabular-nums tracking-tight">{current}</strong><span className="text-sm text-stone-600 dark:text-stone-400">{current === 1 ? 'day' : 'days'}</span></p>
              <div className="mt-3 grid grid-cols-7 gap-1.5" aria-label="Last seven days">{Array.from({ length: 7 }, (_, index) => shiftDay(today, index - 6)).map(day => <div className="grid justify-items-center gap-1.5" key={day} title={dateText(day) + (days.includes(day) ? ', practiced' : ', no activity')}><span className="text-xs font-semibold text-stone-600 dark:text-stone-400">{dateText(day, { weekday: 'short' }).slice(0, 1)}</span><span className={'grid aspect-square w-full max-w-8 place-items-center rounded-md ' + (days.includes(day) ? 'bg-blue-700 text-white dark:bg-blue-300 dark:text-blue-950' : day === today ? 'border border-blue-600 bg-blue-50 text-blue-900 dark:border-blue-400 dark:bg-blue-950 dark:text-blue-300' : 'bg-stone-100 text-stone-500 dark:bg-stone-800 dark:text-stone-400')}>{days.includes(day) ? <Check size={14} aria-hidden="true" /> : <span aria-hidden="true">·</span>}</span></div>)}</div>
              <p className="mt-4 text-sm text-stone-600 dark:text-stone-400">Best {best} · One day of grace</p>
            </section>
            {!data.demo && (data.jobs.length > 0 || data.entries.length > 0 || data.evidence.length > 0 || data.tasks.length > 0) && <Link to="/settings" className={textAction}><ArrowDownToLine size={15} aria-hidden="true" />{lastBackupDue ? 'Backup due' : 'Backed up ' + dateText(data.lastBackup)}</Link>}
          </aside>
        </div>}
        {page === 'jobs' && <JobsScreen workspace={data} impact={snapshot.impact} onJob={job => setModal({ type: 'job', job })}
          onSkill={skill => { setGraphFocus('skill:' + skillKey(skill)); nav('skills') }}
          onAddRound={target => setModal({ type: 'round', target })} onRound={round => setModal({ type: 'round', round })} />}
        {page === 'demo' && <SampleControls workspace={data} busy={busy} recommendation={nextTask?.title}
          onStep={step => void update(state => applyWalkthrough(state, step, today, location.origin), 'Sample updated.', false)}
          onReset={() => void update(resetWalkthrough, 'Sample checks reset.', false)}
          onReload={() => setModal({ type: 'reset-sample' })} />}
        {page === 'skills' && <Suspense fallback={<p className={muted}>Opening graph…</p>}><WorkspaceMap graph={snapshot.graph} workspace={data} selected={graphFocus} onSelect={setGraphFocus} onOpen={openGraphRecord} onEvidence={skill => setModal({ type: 'evidence', skill })} onDependencies={skill => setModal({ type: 'dependencies', skill })} onMerge={skill => setModal({ type: 'merge', skill })} /></Suspense>}
        {page === 'activity' && <ActivityScreen workspace={data} onEntry={entry => setModal({ type: 'checkin', entry })} onRound={round => setModal({ type: 'round', round })} />}
        {page === 'settings' && <div className="grid max-w-5xl items-start gap-6 lg:grid-cols-2 xl:gap-8">
          <section className={card + ' p-5 sm:p-6'}><h2 className="mb-4 font-display text-xl font-bold">Profile</h2><ProfileForm initial={data.profile} onSave={profile => update(state => ({ ...state, profile }), 'Profile saved.', false)} /></section>
          <div className="grid gap-6">
            <section className={card + ' p-5 sm:p-6'}><h2 className="font-display text-xl font-bold">Backups</h2><p className={'my-3 ' + muted}>{lastBackupDue ? 'Weekly backup due.' : 'Last exported ' + dateText(data.lastBackup) + '.'}</p><p className={'mb-3 ' + muted}>The backup file includes your interview notes and feedback.</p><div className="flex flex-wrap gap-2"><button disabled={busy} onClick={exportFile} className={secondary}><ArrowDownToLine size={16} /> Export backup</button><button onClick={() => fileInput.current?.click()} className={secondary}>Restore backup</button></div></section>
            <PeerTransfer data={data} onRestore={backup => setModal({ type: 'restore', backup })} />
            {data.demo && <section className={card + ' p-5 sm:p-6'}><h2 className="font-display text-lg font-bold">Sample workspace</h2><div className="mt-3 flex flex-wrap gap-2"><Link to="/demo-controls" className={secondary}>Manage sample</Link><button onClick={() => setModal({ type: 'reset' })} className={textAction}>Start fresh</button></div></section>}
          </div>
        </div>}
      </main>
    </div>
    <input ref={fileInput} type="file" className="hidden" accept=".json,application/json" onChange={async e => {
      const input = e.currentTarget
      const file = input.files?.[0]
      input.value = ''
      if (!file) return
      try { if (file.size > 2_000_000) throw new Error('This backup is too large.'); setModal({ type: 'restore', backup: readBackup(await file.text()) }) }
      catch (err) { setError(err instanceof Error ? err.message : 'Could not open the backup.') }
    }} />
    {notice && <div role="status" className="fixed bottom-5 right-5 z-20 rounded-lg bg-stone-900 dark:bg-stone-800 px-4 py-3 text-sm font-bold text-white shadow-lg">{notice}</div>}
    {modal && <Dialog key={modal.type} title={modal.type === 'job' ? (modal.job ? 'Edit target job' : 'Add target job') : modal.type === 'round' ? (modal.round ? 'Interview round' : 'Add interview round') : ({ checkin: modal.entry ? 'Edit practice' : 'Log practice', task: modal.task ? 'Edit prep task' : 'Add prep task', evidence: modal.evidence ? 'Edit evidence' : 'Add skill evidence', restore: 'Restore workspace', reset: 'Start a fresh workspace', 'reset-sample': 'Reload sample workspace', dependencies: 'Edit prerequisites', remove: 'Remove record', merge: 'Merge skill' } as const)[modal.type]} onClose={closeModal}>
      {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 dark:bg-red-950 p-3 text-sm text-red-900 dark:text-red-200">{error}</p>}
      <fieldset disabled={busy} className="min-w-0">
        {modal.type === 'checkin' && <CheckinForm data={data} initial={modal.entry} onSave={(entry, followup) => update(state => {
          const existing = state.entries.find(x => x.id !== entry.id && x.day === entry.day && x.text === entry.text && x.skill === entry.skill)
          if (existing) return state
          return { ...state, entries: replace(state.entries, entry), tasks: followup ? replace(state.tasks, { id: 'checkin:' + entry.id, title: followup, detail: entry.text, skill: entry.skill, minutes: 15, done: false, source: 'Daily check-in' }) : state.tasks }
        }, 'Check-in saved.')} />}
        {modal.type === 'job' && <JobForm initial={modal.job} onSave={job => update(state => ({ ...state, jobs: replace(state.jobs, job) }), 'Job saved.')} />}
        {modal.type === 'task' && <>
          <TaskForm data={data} initial={modal.task ?? modal.draftTask} onSave={saveTask} />
          {modal.task?.skill && <Button className={secondary + ' mt-3 w-full'} onClick={() => setModal({ type: 'evidence', skill: modal.task?.skill, suggestedTask: modal.task?.id })}>Link work sample</Button>}
        </>}
        {modal.type === 'dependencies' && modal.skill && <DependencyForm data={data} skill={modal.skill} onSave={dependencies => update(state => ({ ...state, dependencies }), 'Prerequisites saved.')} />}
        {modal.type === 'merge' && modal.skill && <MergeSkillForm data={data} skill={modal.skill} onSave={workspace => update(() => workspace, 'Skills merged.')} />}
        {modal.type === 'evidence' && <EvidenceForm data={data} initial={modal.evidence} suggested={modal.skill ?? ''} suggestedTask={modal.suggestedTask} onSave={evidence => update(state => ({ ...state, evidence: replace(state.evidence, evidence) }), 'Evidence saved.')} />}
        {modal.type === 'round' && <RoundForm data={data} initial={modal.round} target={modal.target} onSave={(round, task) => update(state => ({
          ...state, rounds: replace(state.rounds, round),
          jobs: state.jobs.map(job => job.id === round.jobId && ['Saved', 'Applied'].includes(job.status) ? { ...job, status: 'Interviewing' } : job),
          tasks: task ? replace(state.tasks, { ...task, id: 'followup:' + round.id }) : state.tasks,
          entries: round.done && !state.entries.some(entry => entry.id === 'debrief:' + round.id) ? [{ id: 'debrief:' + round.id, text: 'Debrief: ' + round.title, day: today, skill: task?.skill ?? '' }, ...state.entries] : state.entries,
        }), 'Round saved.')} />}
        {modal.type === 'restore' && <><p className={muted}>This replaces the workspace on this device with {modal.backup?.profile.name || 'the imported profile'}’s backup. Export the current workspace first if you want to keep a copy.</p><div className="mt-4 flex justify-end gap-2"><button className={secondary} onClick={exportFile}>Export current</button><button className={primary} onClick={() => { if (modal.backup) void update(() => modal.backup!, 'Workspace restored.') }}>Restore backup</button></div></>}
        {removable && <div className="mt-4 border-t border-stone-200 pt-3 dark:border-stone-700"><Button className={secondary} onClick={() => setModal({ type: 'remove', removal: removable })}>Remove {removable.kind === 'entry' ? 'practice entry' : removable.kind}</Button></div>}
        {modal.type === 'remove' && modal.removal && <div className="grid gap-4">
          <p className={'wrap-break-word ' + muted}>Remove “{modal.removal.title}” from this workspace? {modal.removal.kind === 'job' && 'This also removes its interview rounds.'}</p>
          <div className="flex justify-end gap-2">
            <Button className={secondary} onClick={closeModal}>Cancel</Button>
            <Button className={primary} onClick={() => update(state => removeRecord(state, modal.removal!), 'Record removed.')}>Remove record</Button>
          </div>
        </div>}
        {modal.type === 'reset' && <><p className={muted}>This clears the current workspace, including any changes you made to the sample data.</p><div className="mt-4 flex justify-end"><button className={primary} onClick={() => void update(() => fresh(false), 'Fresh workspace created.')}>Clear and start fresh</button></div></>}
        {modal.type === 'reset-sample' && <><p className={muted}>Reloading replaces this sample workspace and its edits with the current fictional records.</p>
          <div className="mt-4 flex flex-wrap justify-end gap-2"><Button className={secondary} onClick={exportFile}>Export current</Button>
            <Button className={primary} onClick={() => void update(() => fresh(true, today), 'Sample workspace reloaded.', true, () => { setBudget(25); nav('today') })}>Reload sample</Button>
          </div>
        </>}
      </fieldset>
    </Dialog>}
  </div>
}

function Brand({ compact = false }: { compact?: boolean } = {}) {
  return <div className="flex items-center gap-2.5"><span className="grid size-9 place-items-center rounded-xl bg-blue-700 text-blue-50"><Layers3 size={19} aria-hidden="true" /></span><span className={'font-display text-base font-semibold tracking-tight ' + (compact ? 'hidden min-[390px]:inline' : '')}>Next Round</span></div>
}
function TaskRow({ task, busy, onToggle, onEdit }: { task: Task; busy: boolean; onToggle: () => void; onEdit: () => void }) {
  return <div className="flex min-h-14 items-center gap-1 rounded-lg px-1.5 hover:bg-stone-50 dark:hover:bg-stone-800/60">
    <button disabled={busy} type="button" aria-label={(task.done ? 'Reopen ' : 'Complete ') + task.title} onClick={onToggle} className="grid size-11 shrink-0 place-items-center rounded-lg focus-visible:outline-2 focus-visible:outline-blue-900 dark:focus-visible:outline-blue-300">
      <span className={'grid size-5 place-items-center rounded border ' + (task.done ? 'border-blue-900 bg-blue-700 text-white dark:border-blue-300 dark:bg-blue-300 dark:text-blue-950' : 'border-stone-500 bg-white dark:bg-stone-900')}>{task.done && <Check size={13} aria-hidden="true" />}</span>
    </button>
    <button className={row + ' min-h-11 min-w-0 flex-1 px-2 py-2 text-base font-semibold ' + (task.done ? 'text-stone-500 line-through dark:text-stone-400' : '')} onClick={onEdit}>{task.title}</button>
    <span className="shrink-0 pr-2 text-sm tabular-nums text-stone-600 dark:text-stone-400">{task.minutes} min</span>
  </div>
}
const rootRoute = createRootRoute({ component: App })
const routeTree = rootRoute.addChildren(routes.map(page => createRoute({ getParentRoute: () => rootRoute, path: page.path })))

const oldPage = pages.find(page => location.hash === '#' + page.id)
if (oldPage) history.replaceState(history.state, '', location.pathname + location.search + '#' + oldPage.path)

const router = createRouter({ routeTree, history: createHashHistory(), scrollRestoration: true })
declare module '@tanstack/react-router' {
  interface Register { router: typeof router }
}

createRoot(document.getElementById('root')!).render(<RouterProvider router={router} />)
