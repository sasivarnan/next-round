import { useEffect, useRef, useState, type FormEvent } from 'react'
import { CircleHelp, Mic, MicOff, Sparkles } from 'lucide-react'
import { partitionSample } from './demo'
import { dictate, extract, modelAvailability, speechAvailability, type RequirementSuggestion } from './ai'
import { dayAt, safeUrl, skillKey, skillNames, uid, uniqueSkills, type Entry, type Evidence, type Job, type Profile, type Round, type Task, type Workspace } from './model'
import { field, Label, muted, primary, secondary, Select, textAction } from './ui'

const statuses = ['Saved', 'Applied', 'Interviewing', 'Offer', 'Closed']
const split = (text: string) => uniqueSkills(text.split(/[\n,]+/))
const errorText = (e: unknown) => e instanceof Error ? e.message : 'Something went wrong.'

function useAvailability(check: () => Promise<string>) {
  const [availability, setAvailability] = useState('')
  useEffect(() => {
    let active = true
    void check().then(value => { if (active) setAvailability(value) }, () => { if (active) setAvailability('unavailable') })
    return () => { active = false }
  }, [check])
  return availability
}

function useSuggestion() {
  const availability = useAvailability(modelAvailability)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  async function run<T>(work: () => Promise<T>, apply: (result: T) => string) {
    setBusy(true); setNotice('')
    try { setNotice(apply(await work())) }
    catch (error) { setNotice(errorText(error)) }
    finally { setBusy(false) }
  }
  return { availability, busy, notice, setNotice, run }
}
function Suggestion({ availability, busy, notice, onClick, disabled, label }: { availability: string; busy: boolean; notice: string; onClick: () => void; disabled?: boolean; label: string }) {
  if (availability === 'unavailable') return <p className={muted}>On-device suggestions are unavailable here. Enter the details below.</p>
  return <div className="grid gap-2"><div><button type="button" disabled={!availability || busy || disabled} onClick={onClick} className={secondary}><Sparkles size={16} />{busy ? 'Reviewing on this device…' : availability === 'downloadable' ? label + ' (download model)' : label}</button></div>{notice && <p role="status" className={muted}>{notice}</p>}</div>
}

export function JobForm({ initial, onSave }: { initial?: Job; onSave: (job: Job) => Promise<void> }) {
  const [title, setTitle] = useState(initial?.title ?? '')
  const [company, setCompany] = useState(initial?.company ?? '')
  const [url, setUrl] = useState(initial?.url ?? '')
  const [status, setStatus] = useState(initial?.status ?? 'Saved')
  const [description, setDescription] = useState(initial?.description ?? '')
  const [requirements, setRequirements] = useState(initial?.requirements.join('\n') ?? '')
  const [sources, setSources] = useState<{name: string; quote: string}[]>(initial?.sources ?? [])
  const [review, setReview] = useState<RequirementSuggestion[]>([])
  const ai = useSuggestion()
  return <form className="grid gap-4" onSubmit={e => { e.preventDefault(); if (!title.trim() || !company.trim()) return; void onSave({ id: initial?.id ?? uid(), title: title.trim(), company: company.trim(), url: safeUrl(url), status, description: description.trim(), requirements: split(requirements), sources: sources.filter(item => split(requirements).some(skill => matchingSkill(skill, item.name)) && description.includes(item.quote)) }) }}>
    <div className="grid gap-3 sm:grid-cols-2">
      <Label title="Job title"><input required className={field} value={title} onChange={e => setTitle(e.target.value)} placeholder="Product Data Analyst" /></Label>
      <Label title="Company"><input required className={field} value={company} onChange={e => setCompany(e.target.value)} placeholder="Company name" /></Label>
    </div>
    <Label title="Posting link"><input type="url" className={field} value={url} onChange={e => setUrl(e.target.value)} placeholder="https://" /></Label>
    <Label title="Status"><Select value={status} onChange={e => setStatus(e.target.value)}>{statuses.map(s => <option key={s}>{s}</option>)}</Select></Label>
    <Label title="Job description"><textarea className={field} rows={4} maxLength={24000} value={description} onChange={e => { setDescription(e.target.value); setSources([]); setReview([]) }} placeholder="Paste the posting here to extract its requirements." /></Label>
    <Suggestion {...ai} label="Extract requirements" disabled={!description.trim()} onClick={() => void ai.run(() => extract('job', description), result => {
      const matches = result.requirements.filter(item => description.includes(item.quote))
      setReview(matches)
      return matches.length ? 'Confirm the requirements you want to add.' : 'No source-backed requirements were found. You can add them below.'
    })} />
    {review.length > 0 && <ul className="divide-y divide-stone-200 rounded-lg border border-stone-200 dark:divide-stone-700 dark:border-stone-700">
      {review.filter(item => description.includes(item.quote)).map((item, index) => <li key={index} className="flex flex-wrap items-center justify-between gap-2 p-3">
        <div className="min-w-0 flex-1"><p className="text-sm font-bold">{item.name}</p><p className={muted}>“{item.quote}”</p></div>
        <button type="button" className={secondary} aria-label={'Confirm requirement ' + item.name} onClick={() => {
          setRequirements(current => uniqueSkills([...split(current), item.name]).join('\n'))
          setSources(current => [...current.filter(source => !matchingSkill(source.name, item.name)), { name: item.name, quote: item.quote }])
          setReview(current => current.filter(suggestion => suggestion !== item))
        }}>Confirm</button>
      </li>)}
    </ul>}
    {sources.length > 0 && <details className="rounded-lg bg-stone-50 dark:bg-stone-950 p-3 text-sm"><summary className="cursor-pointer font-bold">Source excerpts</summary><ul className="mt-2 grid gap-2">{sources.map((s, index) => <li key={index}><strong>{s.name}</strong> · {s.quote}</li>)}</ul></details>}
    <Label title="Requirements, one per line"><textarea className={field} rows={3} value={requirements} onChange={e => setRequirements(e.target.value)} placeholder="SQL fundamentals" /></Label>
    <div className="flex justify-end"><button className={primary}>{initial ? 'Save changes' : 'Save job'}</button></div>
  </form>
}
export function ProfileForm({ initial, onSave, onDirtyChange }: { initial: Profile; onSave: (profile: Profile) => Promise<void>; onDirtyChange: (dirty: boolean) => void }) {
  const [name, setName] = useState(initial.name)
  const [role, setRole] = useState(initial.role)
  const [skills, setSkills] = useState(initial.skills.join('\n'))
  const dirty = name !== initial.name || role !== initial.role || skills !== initial.skills.join('\n')
  useEffect(() => {
    onDirtyChange(dirty)
    return () => onDirtyChange(false)
  }, [dirty, onDirtyChange])
  return <form className="grid gap-4" onSubmit={e => { e.preventDefault(); void onSave({ ...initial, name: name.trim(), role: role.trim(), skills: split(skills) }) }}>
    <Label title="Name"><input className={field} value={name} onChange={e => setName(e.target.value)} /></Label>
    <Label title="Target role"><input className={field} value={role} onChange={e => setRole(e.target.value)} /></Label>
    <Label title="Current skills, one per line"><textarea rows={5} className={field} value={skills} onChange={e => setSkills(e.target.value)} /></Label>
    <button className={primary}>Save profile</button>
  </form>
}

function SkillInput({ data, skill, onChange, id }: { data: Workspace; skill: string; onChange: (s: string) => void; id: string }) {
  return <Label title="Skill"><input className={field} list={id} value={skill} onChange={e => onChange(e.target.value)} placeholder="Choose or enter a skill" /><datalist id={id}>{skillNames(data).map(s => <option key={s} value={s} />)}</datalist></Label>
}
export function CheckinForm({ data, initial, onSave }: { data: Workspace; initial?: Entry; onSave: (entry: Entry, followup: string) => Promise<void> }) {
  const [text, setText] = useState(initial?.text ?? '')
  const [skill, setSkill] = useState(initial?.skill ?? '')
  const speech = useAvailability(speechAvailability)
  const [followup, setFollowup] = useState('')
  const [quote, setQuote] = useState('')
  const [speaking, setSpeaking] = useState(false)
  const mic = useRef<{stop(): void} | null>(null)
  const ai = useSuggestion()
  useEffect(() => () => { mic.current?.stop() }, [])
  return <form className="grid gap-4" onSubmit={e => { e.preventDefault(); if (text.trim()) void onSave({id: initial?.id ?? uid(), text: text.trim(), day: initial?.day ?? dayAt(new Date(), data.profile.zone), skill: skill.trim()}, followup.trim()) }}>
    <Label title="What did you do today?"><textarea className={field} required rows={5} maxLength={8000} value={text} onChange={e => { setText(e.target.value); setQuote('') }} placeholder="I practiced two SQL queries and want to get better at explaining my approach." /></Label>
    <div className="flex flex-wrap gap-2">
      {speech === 'available' && <button type="button" className={secondary} onClick={async () => {
        if (speaking) { mic.current?.stop(); return }
        try { mic.current = await dictate(value => {setText(old => [old, value].filter(Boolean).join(' ')); setQuote('')}, () => setSpeaking(false), () => { setSpeaking(false); ai.setNotice('Dictation stopped. You can type your check-in.') }); setSpeaking(true) }
        catch (error) { ai.setNotice(errorText(error)) }
      }}>{speaking ? <MicOff size={16} /> : <Mic size={16} />}{speaking ? 'Stop dictation' : 'Dictate'}</button>}
      {ai.availability && ai.availability !== 'unavailable' && <button type="button" className={secondary} disabled={!text.trim() || ai.busy} onClick={() => void ai.run(() => extract('checkin', text, skillNames(data)), result => { setSkill(result.skill); setFollowup(result.action); setQuote(result.quote); return 'Review the skill and next step before saving.' })}><Sparkles size={16} />{ai.busy ? 'Reviewing…' : ai.availability === 'downloadable' ? 'Suggest update (download model)' : 'Suggest update'}</button>}
    </div>
    {(speech === 'unavailable' || ai.availability === 'unavailable') && <p className={muted}>{speech === 'unavailable' && ai.availability === 'unavailable' ? 'On-device dictation and suggestions are unavailable here.' : speech === 'unavailable' ? 'On-device dictation is unavailable here.' : 'On-device suggestions are unavailable here.'}</p>}
    {ai.notice && <p role="status" className={muted}>{ai.notice}</p>}
    {quote && <p className="rounded-lg bg-stone-50 dark:bg-stone-950 p-3 text-sm text-stone-700 dark:text-stone-300">“{quote}”</p>}
    <SkillInput data={data} skill={skill} onChange={setSkill} id="checkin-skill" />
    <Label title="Follow-up task (optional)"><input className={field} value={followup} onChange={e => setFollowup(e.target.value)} /></Label>
    <button className={primary}>{initial ? 'Save changes' : 'Save check-in'}</button>
  </form>
}
export function TaskForm({ data, initial, onSave }: { data: Workspace; initial?: Task; onSave: (task: Task) => Promise<void> }) {
  const [title, setTitle] = useState(initial?.title ?? '')
  const [skill, setSkill] = useState(initial?.skill ?? '')
  const [detail, setDetail] = useState(initial?.detail ?? '')
  const [minutes, setMinutes] = useState(initial?.minutes ?? 15)
  const [showToday, setShowToday] = useState(initial?.showToday !== false)
  return <form className="grid gap-4" onSubmit={e => { e.preventDefault(); if (title.trim()) void onSave({ id: initial?.id ?? uid(), title: title.trim(), skill: skill.trim(), detail: detail.trim(), minutes, done: initial?.done ?? false, source: initial?.source ?? '', showToday }) }}>
    <Label title="Task"><input required className={field} value={title} onChange={e => setTitle(e.target.value)} /></Label>
    <SkillInput data={data} skill={skill} onChange={setSkill} id="task-skill" />
    <Label title="What will count as done?"><textarea rows={3} className={field} value={detail} onChange={e => setDetail(e.target.value)} /></Label>
    <Label title="Estimated minutes"><input required type="number" min={1} max={600} className={field} value={minutes} onChange={e => setMinutes(e.target.valueAsNumber)} /></Label>
    <label className="flex min-h-11 items-center gap-3 text-sm font-semibold"><input type="checkbox" className="size-5 accent-blue-900 dark:accent-blue-300" checked={showToday} onChange={event => setShowToday(event.target.checked)} /> Show on Today</label>
    <button className={primary}>Save task</button>
  </form>
}
export function EvidenceForm({ data, suggested, initial, suggestedTask, onSave }: { data: Workspace; suggested: string; initial?: Evidence; suggestedTask?: string; onSave: (evidence: Evidence) => Promise<void> }) {
  const sampleUrl = data.demo && !initial && suggestedTask === partitionSample.taskId ? new URL(import.meta.env.BASE_URL + partitionSample.path, location.origin).href : ''
  const [title, setTitle] = useState(initial?.title ?? (sampleUrl ? partitionSample.title : ''))
  const [skill, setSkill] = useState(initial?.skill ?? suggested)
  const [url, setUrl] = useState(initial?.url ?? sampleUrl)
  const [confirmed, setConfirmed] = useState(initial?.confirmed ?? false)
  const [taskId, setTaskId] = useState(initial?.taskId ?? suggestedTask ?? '')
  const link = safeUrl(url)
  return <form className="grid gap-4" onSubmit={e => { e.preventDefault(); if (title.trim() && skill.trim()) void onSave({ id: initial?.id ?? uid(), title: title.trim(), skill: skill.trim(), url: link, confirmed: Boolean(confirmed && link), taskId: taskId || undefined }) }}>
    <Label title="Evidence title"><input required className={field} value={title} onChange={e => setTitle(e.target.value)} placeholder="Customer retention analysis" /></Label>
    <SkillInput data={data} skill={skill} onChange={value => {setSkill(value); setConfirmed(false)}} id="evidence-skill" />
    <Label title="Link to your work (optional)"><input type="url" className={field} value={url} onChange={e => {setUrl(e.target.value); setConfirmed(false)}} placeholder="https://" /></Label>
    {sampleUrl && link === sampleUrl && <a href={sampleUrl} target="_blank" rel="noreferrer" className={textAction + ' w-fit'}>Open sample SQL</a>}
    {!!data.tasks.length && <Label title="Related drill (optional)"><Select value={taskId} onChange={event => setTaskId(event.target.value)}>
      <option value="">Choose a drill</option>{data.tasks.map(task => <option key={task.id} value={task.id}>{task.title}</option>)}
    </Select></Label>}
    {link ? <label className="flex min-h-11 items-center gap-3 text-sm font-semibold"><input type="checkbox" className="size-5 accent-blue-900 dark:accent-blue-300" checked={confirmed} onChange={event => setConfirmed(event.target.checked)} /> I reviewed this sample for the selected skill.</label>
      : <p className={muted}>Link a sample or save a skill note.</p>}
    <button className={primary}>{initial ? 'Save changes' : 'Save evidence'}</button>
  </form>
}
export function RoundForm({ data, initial, target, onSave }: { data: Workspace; initial?: Round; target?: string; onSave: (round: Round, task: Task | undefined) => Promise<void> }) {
  const [jobId, setJobId] = useState(initial?.jobId ?? target ?? data.jobs[0]?.id ?? '')
  const [title, setTitle] = useState(initial?.title ?? '')
  const [date, setDate] = useState(initial?.date ?? '')
  const [feedback, setFeedback] = useState(initial?.feedback ?? '')
  const [reflection, setReflection] = useState(initial?.reflection ?? '')
  const [done, setDone] = useState(initial?.done ?? false)
  const [skill, setSkill] = useState('')
  const [task, setTask] = useState('')
  const [quote, setQuote] = useState('')
  const ai = useSuggestion()
  const source = [feedback.trim() && 'Interviewer feedback: ' + feedback.trim(), reflection.trim() && 'Self-assessment: ' + reflection.trim()].filter(Boolean).join('\n')
  if (!data.jobs.length) return <div className="flex items-center gap-2 text-stone-700 dark:text-stone-300"><CircleHelp size={18} /> Save a job before adding an interview round.</div>
  function submit(e: FormEvent) {
    e.preventDefault()
    if (!title.trim() || !jobId) return
    const round = { id: initial?.id ?? uid(), jobId, title: title.trim(), date, feedback: feedback.trim(), reflection: reflection.trim(), done }
    void onSave(round, task.trim() ? { id: uid(), title: task.trim(), skill: skill.trim(), detail: quote, minutes: 15, done: false, source: title.trim() } : undefined)
  }
  return <form className="grid gap-4" onSubmit={submit}>
    <Label title="Target job"><Select value={jobId} onChange={e => setJobId(e.target.value)}>{data.jobs.map(j => <option key={j.id} value={j.id}>{j.company} · {j.title}</option>)}</Select></Label>
    <div className="grid gap-3 sm:grid-cols-2">
      <Label title="Round title"><input required className={field} value={title} onChange={e => setTitle(e.target.value)} /></Label>
      <Label title="Date"><input type="date" className={field} value={date} onChange={e => setDate(e.target.value)} /></Label>
    </div>
    <label className="flex items-center gap-2 text-sm font-bold"><input type="checkbox" className="size-4 accent-blue-900 dark:accent-blue-400" checked={done} onChange={e => setDone(e.target.checked)} /> Round complete</label>
    <Label title="Interviewer feedback"><textarea className={field} rows={3} maxLength={8000} value={feedback} onChange={e => {setFeedback(e.target.value); setQuote('')}} /></Label>
    <Label title="Your reflection"><textarea className={field} rows={3} maxLength={8000} value={reflection} onChange={e => {setReflection(e.target.value); setQuote('')}} /></Label>
    <Suggestion {...ai} label="Suggest a prep action" disabled={!source} onClick={() => void ai.run(() => extract('feedback', source, skillNames(data)), result => { setSkill(result.skill); setTask(result.action); setQuote(result.quote); return 'Review the suggested action before saving.' })} />
    {quote && <p className="rounded-lg bg-stone-50 dark:bg-stone-950 p-3 text-sm text-stone-700 dark:text-stone-300">“{quote}”</p>}
    <SkillInput data={data} skill={skill} onChange={setSkill} id="round-skill" />
    <Label title="Follow-up task (optional)"><input className={field} value={task} onChange={e => setTask(e.target.value)} /></Label>
    <button className={primary}>Save round</button>
  </form>
}
export function matchingSkill(a: string, b: string) { return Boolean(a && b && skillKey(a) === skillKey(b)) }
