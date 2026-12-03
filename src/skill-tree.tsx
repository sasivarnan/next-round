import { useState } from 'react'
import { Button } from '@ui-sdk/react/button'
import { dependencyCycle, mergeSkills, skillDependencies, skillKey, skillNames, type SkillDependency, type Workspace } from './model'
import { field, Label, muted, primary } from './ui'

export function DependencyForm({ data, skill, onSave }: { data: Workspace; skill: string; onSave: (edges: SkillDependency[]) => Promise<void> }) {
  const edges = skillDependencies(data)
  const key = skillKey(skill)
  const [selected, setSelected] = useState(() => edges.filter(edge => skillKey(edge.skill) === key).map(edge => skillKey(edge.prerequisite)))
  const skills = skillNames(data).filter(name => skillKey(name) !== key)
  const updated = [...edges.filter(edge => skillKey(edge.skill) !== key), ...skills.filter(name => selected.includes(skillKey(name))).map(prerequisite => ({ skill, prerequisite }))]
  const cycle = dependencyCycle(updated)
  return <form className="grid gap-4" onSubmit={event => { event.preventDefault(); if (!cycle) void onSave(updated) }}>
    <p className={muted}>Choose which skills are useful to learn before {skill}.</p>
    <div className="grid max-h-64 gap-1 overflow-auto">
      {skills.length ? skills.map(name => {
        const id = skillKey(name)
        return <label className="flex items-center gap-3 rounded-lg px-2 py-2 text-sm font-semibold hover:bg-stone-100 dark:hover:bg-stone-800" key={id}><input type="checkbox" className="size-4 accent-blue-900 dark:accent-blue-400" checked={selected.includes(id)} onChange={event => setSelected(values => event.target.checked ? [...values, id] : values.filter(value => value !== id))} />{name}</label>
      }) : <p className={muted}>Add another skill before setting a prerequisite.</p>}
    </div>
    {cycle && <p role="alert" className="text-sm font-bold text-red-800 dark:text-red-300">These links would create a circular dependency.</p>}
    <Button type="submit" className={primary} disabled={cycle}>Save prerequisites</Button>
  </form>
}

export function MergeSkillForm({ data, skill, onSave }: { data: Workspace; skill: string; onSave: (workspace: Workspace) => Promise<void> }) {
  const [target, setTarget] = useState('')
  const [error, setError] = useState('')
  const options = skillNames(data).filter(name => skillKey(name) !== skillKey(skill))
  return <form className="grid gap-4" onSubmit={event => {
    event.preventDefault()
    if (!target) return
    try { void onSave(mergeSkills(data, skill, target)) }
    catch (error) { setError(error instanceof Error ? error.message : 'Could not merge these skills.') }
  }}>
    <p className={muted}>Move requirements, drills, and evidence from {skill} to one existing skill. Your original posting text and notes stay intact.</p>
    <Label title="Keep this skill"><select required className={field} value={target} onChange={event => setTarget(event.target.value)}><option value="">Choose a skill</option>{options.map(option => <option key={option}>{option}</option>)}</select></Label>
    {error && <p role="alert" className="text-sm text-red-800 dark:text-red-300">{error}</p>}
    <Button type="submit" disabled={!target} className={primary}>Merge skills</Button>
  </form>
}
