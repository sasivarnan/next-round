import { shiftDay, type Workspace } from './model'

const walkthroughClosedJob = 'walkthrough-closed-job'
export const partitionSample = {
  taskId: 'followup:round-screen',
  title: 'Partition by customer',
  path: 'demo/window-functions.sql',
}
export const walkthroughSteps = ['note', 'prerequisite', 'closed', 'sample'] as const
export type WalkthroughStep = typeof walkthroughSteps[number]
export const walkthroughLabels: Record<WalkthroughStep, string> = {
  note: 'Add an unconfirmed skill note',
  prerequisite: 'Confirm a prerequisite sample',
  closed: 'Schedule a closed job round',
  sample: 'Confirm the Window functions sample',
}

export function applyWalkthrough(data: Workspace, step: WalkthroughStep, today: string, baseUrl: string | URL): Workspace {
  if (!data.demo || walkthroughDone(data, step)) return data
  if (step === 'closed') {
    const closed = data.jobs.find(job => job.id === 'job-closed' && job.status === 'Closed') ??
      data.jobs.find(job => job.id === walkthroughClosedJob && job.status === 'Closed')
    const jobId = closed?.id ?? walkthroughClosedJob
    const jobs = data.jobs.some(job => job.id === jobId) ? data.jobs : [
      ...data.jobs, { id: jobId, title: 'Growth Analyst', company: 'Canopy', url: '', description: '', status: 'Closed', requirements: ['Experiment design'] },
    ]
    return { ...data, jobs, rounds: [...data.rounds, { id: 'walkthrough-closed', jobId, title: 'Closed application round', date: today, feedback: '', reflection: '', done: false }] }
  }
  const prerequisite = step === 'prerequisite'
  const linked = step !== 'note'
  const drill = data.tasks.find(task => task.id === partitionSample.taskId) ?? data.tasks.find(task => task.id === 'task-window')
  return {
    ...data, evidence: [...data.evidence, {
      id: 'walkthrough-' + step, title: prerequisite ? 'Synthetic SQL fundamentals sample' : linked ? partitionSample.title : 'Window functions practice note',
      skill: prerequisite ? 'SQL fundamentals' : 'Window functions',
      url: linked ? new URL(prerequisite ? 'demo/sql-fundamentals.sql' : partitionSample.path, baseUrl).href : '',
      confirmed: linked, taskId: step === 'sample' ? drill?.id : undefined,
    }],
  }
}

export function walkthroughDone(data: Workspace, step: WalkthroughStep) {
  return (step === 'closed' ? data.rounds : data.evidence).some(item => item.id === 'walkthrough-' + step)
}

export const judgeDate = '2026-12-03'
export const judgeInterview = shiftDay(judgeDate, 1)

export function resetWalkthrough(data: Workspace): Workspace {
  const ids = new Set(walkthroughSteps.map(step => 'walkthrough-' + step))
  const rounds = data.rounds.filter(round => !ids.has(round.id))
  const jobs = rounds.some(round => round.jobId === walkthroughClosedJob) ? data.jobs : data.jobs.filter(job => job.id !== walkthroughClosedJob)
  return { ...data, jobs, evidence: data.evidence.filter(evidence => !ids.has(evidence.id)), rounds }
}
