import { useEffect, useMemo, useState } from 'react'
import dagre from '@dagrejs/dagre'
import { Background, Controls, Handle, MarkerType, Position, ReactFlow, ReactFlowProvider, useReactFlow, type Edge, type Node, type NodeProps } from '@xyflow/react'
import { Button } from '@ui-sdk/react/button'
import { Dialog, DialogBackdrop, DialogClose, DialogContent, DialogTitle, DialogTrigger } from '@ui-sdk/react/dialog'
import { BriefcaseBusiness, CalendarDays, ClipboardList, FileCheck2, GitBranch, Maximize, NotebookPen, Search, UserRound, X } from 'lucide-react'
import { findGraphNodes, neighborhood, profileKey, type GraphNode, type RecordKind, type WorkspaceGraph } from './graph'
import { safeUrl, type Workspace } from './model'
import { card, field, muted, secondary, StatusPill, textAction } from './ui'

const kindInfo = {
  profile: { label: 'Workspace', icon: UserRound, style: 'bg-stone-100 text-stone-800 dark:bg-stone-800 dark:text-stone-200' },
  job: { label: 'Job', icon: BriefcaseBusiness, style: 'bg-stone-100 text-stone-800 dark:bg-stone-800 dark:text-stone-200' },
  skill: { label: 'Skill', icon: GitBranch, style: 'bg-stone-100 text-stone-800 dark:bg-stone-800 dark:text-stone-200' },
  task: { label: 'Task', icon: ClipboardList, style: 'bg-stone-100 text-stone-800 dark:bg-stone-800 dark:text-stone-200' },
  round: { label: 'Interview', icon: CalendarDays, style: 'bg-stone-100 text-stone-800 dark:bg-stone-800 dark:text-stone-200' },
  entry: { label: 'Practice', icon: NotebookPen, style: 'bg-stone-100 text-stone-800 dark:bg-stone-800 dark:text-stone-200' },
  evidence: { label: 'Evidence', icon: FileCheck2, style: 'bg-stone-100 text-stone-800 dark:bg-stone-800 dark:text-stone-200' },
} satisfies Record<RecordKind, { label: string; icon: typeof UserRound; style: string }>

const relLabels: Record<string, [string, string]> = {
  targets: ['Target job', 'Targeted by'], knows: ['Current skill', 'Known by'],
  requires: ['Requires', 'Required by'], practices: ['Practices', 'Practice task'],
  demonstrates: ['Demonstrates', 'Work sample'], notes: ['Notes this skill', 'Skill note'], reports: ['Practiced', 'Practice log'],
  'belongs-to': ['For job', 'Interview round'], 'builds-on': ['Prerequisite', 'Builds on this'],
  'next-step': ['Next task', 'Based on'], debriefs: ['Debriefs', 'Debrief'], produced: ['Work sample', 'Produced by'], completes: ['Completes', 'Completion log'],
  includes: ['Includes', 'Workspace'],
}
type FlowNode = Node<{ record: GraphNode; active: boolean }, 'record'>
type Props = {
  graph: WorkspaceGraph; workspace: Workspace; selected: string; onSelect: (key: string) => void
  onOpen: (record: GraphNode) => void; onEvidence: (skill: string) => void; onDependencies: (skill: string) => void; onMerge: (skill: string) => void
}
const width = 176, height = 68
const fitOptions = { padding: 0.18, maxZoom: 1 }

function RecordNode({ data }: NodeProps<FlowNode>) {
  const kind = kindInfo[data.record.kind]
  const Icon = kind.icon
  return <div className={'grid h-17 w-44 content-center rounded-xl border px-3 shadow-sm ' + (data.active ? 'border-blue-800 bg-blue-50 ring-2 ring-blue-800/20 dark:border-blue-400 dark:bg-stone-900 dark:ring-blue-400/20' : 'border-stone-300 bg-white dark:border-stone-600 dark:bg-stone-900')}>
    <Handle type="target" position={Position.Left} className="opacity-0" />
    <div className="flex items-center gap-2">
      <span className={'grid size-8 shrink-0 place-items-center rounded-lg ' + kind.style}><Icon size={15} aria-hidden="true" /></span>
      <div className="min-w-0"><span className="block text-xs font-semibold text-stone-600 dark:text-stone-400">{kind.label}</span><span className="line-clamp-2 text-sm font-bold leading-tight text-stone-900 dark:text-stone-100">{data.record.title}</span></div>
    </div>
    <Handle type="source" position={Position.Right} className="opacity-0" />
  </div>
}

const nodeTypes = { record: RecordNode }
function buildLayout(graph: WorkspaceGraph, selected: string): { nodes: FlowNode[]; edges: Edge[] } {
  const layout = new dagre.graphlib.Graph({ multigraph: true })
  layout.setGraph({ rankdir: 'LR', ranksep: 67, nodesep: 24, marginx: 18, marginy: 18 })
  layout.setDefaultEdgeLabel(() => ({}))
  for (const record of graph.nodes) layout.setNode(record.key, { width, height })
  for (const [index, edge] of graph.links.entries()) layout.setEdge(edge.from, edge.to, {}, String(index))
  dagre.layout(layout)
  return {
    nodes: graph.nodes.map(record => {
      const { x, y } = layout.node(record.key)
      const active = record.key === selected
      return { id: record.key, data: { record, active }, ariaLabel: kindInfo[record.kind].label + ': ' + record.title, type: 'record', position: { x: x - width / 2, y: y - height / 2 } }
    }),
    edges: graph.links.map((edge, index) => ({
      id: String(index), source: edge.from, target: edge.to, type: 'smoothstep', focusable: false,
      className: edge.from === selected || edge.to === selected ? '[&_.react-flow__edge-path]:stroke-blue-800 dark:[&_.react-flow__edge-path]:stroke-blue-400' : '[&_.react-flow__edge-path]:stroke-stone-400 dark:[&_.react-flow__edge-path]:stroke-stone-500',
      markerEnd: { type: MarkerType.ArrowClosed },
    })),
  }
}

function FlowCanvas({ graph, selected, onSelect }: Pick<Props, 'graph' | 'selected' | 'onSelect'>) {
  const flow = useReactFlow<FlowNode>()
  const layout = useMemo(() => buildLayout(graph, selected), [graph, selected])
  useEffect(() => {
    const frame = requestAnimationFrame(() => { void flow.fitView(fitOptions) })
    return () => cancelAnimationFrame(frame)
  }, [flow.fitView, graph])
  return <div className="h-96 min-h-0 bg-stone-50 dark:bg-stone-950 sm:h-120 xl:h-132">
    <ReactFlow<FlowNode>
      nodes={layout.nodes} edges={layout.edges} nodeTypes={nodeTypes} nodesDraggable={false} nodesConnectable={false}
      onNodeClick={(_, node) => onSelect(node.id)}
      onNodeDoubleClick={(_, node) => onSelect(node.id)} onSelectionChange={({ nodes }) => {
        if (nodes.length === 1) onSelect(nodes[0].id)
      }}
      fitView fitViewOptions={fitOptions} minZoom={0.08} maxZoom={2}
      zoomOnScroll={false} zoomOnDoubleClick={false} proOptions={{ hideAttribution: true }}
    >
      <Background gap={20} size={1} className="text-stone-300 dark:text-stone-700" aria-hidden="true" />
      <Controls showFitView={false} showInteractive={false} className="overflow-hidden rounded-lg border border-stone-200 shadow-none dark:border-stone-700 [&_button]:size-11 [&_button]:border-stone-200 [&_button]:bg-white [&_button]:text-stone-900 [&_button]:focus-visible:outline-2 [&_button]:focus-visible:outline-offset-[-2px] [&_button]:focus-visible:outline-blue-800 [&_button]:dark:border-stone-700 [&_button]:dark:bg-stone-900 [&_button]:dark:text-stone-100 [&_button]:dark:focus-visible:outline-blue-300" />
    </ReactFlow>
  </div>
}

function FindRecord({ graph, onChoose }: { graph: WorkspaceGraph; onChoose: (key: string) => void }) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const results = useMemo(() => findGraphNodes(graph.nodes, query, kind => kindInfo[kind].label), [graph.nodes, query])
  const visible = results.slice(0, 30)
  function choose(key: string) {
    onChoose(key)
    setOpen(false)
  }
  return <Dialog open={open} onOpenChange={value => { setOpen(value); if (value) setQuery('') }}>
    <DialogTrigger className={secondary + ' min-h-11'}><Search size={16} aria-hidden="true" /> Find</DialogTrigger>
    <DialogBackdrop className="fixed inset-0 z-40 bg-stone-950/60" />
    <DialogContent initialFocus="#graph-query" className="fixed left-1/2 top-1/2 z-50 flex max-h-[85dvh] w-11/12 max-w-md -translate-x-1/2 -translate-y-1/2 flex-col rounded-2xl border border-stone-200 bg-white p-4 text-stone-900 shadow-xl dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100">
      <div className="mb-2 flex items-center justify-between gap-2">
        <DialogTitle className="font-display text-lg font-bold">Find a record</DialogTitle>
        <DialogClose aria-label="Close search" className="grid size-11 shrink-0 place-items-center rounded-lg hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-blue-800 dark:hover:bg-stone-800 dark:focus-visible:outline-blue-300"><X size={20} /></DialogClose>
      </div>
      <form onSubmit={event => { event.preventDefault(); if (results.length === 1) choose(results[0].key) }}>
        <label className="sr-only" htmlFor="graph-query">Search by name or record type</label>
        <input id="graph-query" type="search" value={query} onChange={event => setQuery(event.target.value)} className={field} placeholder="Search jobs, skills, tasks…" autoComplete="off" />
      </form>
      <p role="status" className="my-2 text-sm text-stone-600 dark:text-stone-400">{results.length ? results.length + (results.length === 1 ? ' record' : ' records') + (results.length > visible.length ? ' · refine to see other matches' : '') : 'No matching records.'}</p>
      <ul className="min-h-0 overflow-y-auto overscroll-contain">
        {visible.map(record => {
          const kind = kindInfo[record.kind]
          return <li key={record.key}><Button className="grid min-h-11 w-full gap-0.5 rounded-lg px-2 py-2 text-left hover:bg-stone-100 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-800 dark:hover:bg-stone-800 dark:focus-visible:outline-blue-300" onClick={() => choose(record.key)}>
            <span className="break-words text-sm font-bold">{record.title}</span><span className="text-xs text-stone-600 dark:text-stone-400">{kind.label}</span>
          </Button></li>
        })}
      </ul>
    </DialogContent>
  </Dialog>
}

function FitButton() {
  const { fitView } = useReactFlow()
  return <Button className={secondary + ' min-h-11'} onClick={() => { void fitView(fitOptions) }}><Maximize size={16} aria-hidden="true" /> Fit to view</Button>
}

export function WorkspaceMap({ graph, workspace, selected, onSelect, onOpen, onEvidence, onDependencies, onMerge }: Props) {
  const [scope, setScope] = useState<'focus' | 'all'>('focus')
  const record = graph.nodes.find(item => item.key === selected) ?? graph.nodes.find(item => item.key === profileKey)
  const currentKey = record?.key ?? profileKey
  const visible = useMemo(() => scope === 'all' ? graph : neighborhood(graph, currentKey, 2), [graph, scope, currentKey])
  if (!record) return null
  const byKey = new Map(graph.nodes.map(node => [node.key, node]))
  const related = graph.links.flatMap(edge => {
    const point = edge.from === record.key ? 0 : edge.to === record.key ? 1 : -1
    if (point === -1) return []
    const item = byKey.get(point === 0 ? edge.to : edge.from)
    return item ? [{ item, label: relLabels[edge.kind]?.[point] ?? edge.kind }] : []
  })
  const kind = kindInfo[record.kind]
  const Icon = kind.icon
  const id = record.key.slice(record.kind.length + 1)
  const job = record.kind === 'job' ? workspace.jobs.find(item => item.id === id) : undefined
  const task = record.kind === 'task' ? workspace.tasks.find(item => item.id === id) : undefined
  const entry = record.kind === 'entry' ? workspace.entries.find(item => item.id === id) : undefined
  const evidence = record.kind === 'evidence' ? workspace.evidence.find(item => item.id === id) : undefined

  return <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_18rem]">
    <ReactFlowProvider>
      <section className={card + ' min-w-0 overflow-hidden'} aria-label="Workspace graph">
        <div className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <FindRecord graph={graph} onChoose={key => { setScope('focus'); onSelect(key) }} />
            <FitButton />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm text-stone-600 dark:text-stone-400" role="status">{scope === 'all' ? graph.nodes.length : visible.nodes.length + ' of ' + graph.nodes.length} records</span>
            <div className="inline-flex rounded-lg bg-stone-100 p-1 dark:bg-stone-800" aria-label="Visible records" role="group">
              {(['focus', 'all'] as const).map(value => <Button key={value} aria-pressed={scope === value}
                className={'min-h-11 rounded-md px-3 py-1.5 text-sm font-bold focus-visible:outline-2 focus-visible:outline-blue-800 dark:focus-visible:outline-blue-300 ' + (scope === value ? 'bg-white text-stone-900 shadow-sm dark:bg-stone-700 dark:text-stone-100' : 'text-stone-600 hover:bg-stone-200 dark:text-stone-300 dark:hover:bg-stone-700')}
                onClick={() => setScope(value)}>{value === 'all' ? 'Full graph' : 'Nearby'}</Button>)}
            </div>
          </div>
        </div>
        <FlowCanvas graph={visible} selected={currentKey} onSelect={onSelect} />
      </section>
    </ReactFlowProvider>
    <section className={card + ' min-w-0 p-5'} aria-label="Selected record">
      <span className={'inline-flex items-center gap-1.5 ' + muted}><Icon size={15} aria-hidden="true" />{kind.label}</span>
      <h2 className="mt-1 wrap-break-word font-display text-xl font-bold">{entry ? 'Practice entry' : record.title}</h2>
      {job && <div className="mt-2 flex flex-wrap items-center gap-2"><span className={muted}>{job.company}</span><StatusPill status={job.status} /></div>}
      {evidence && <div className="mt-2"><StatusPill status={evidence.confirmed && safeUrl(evidence.url) ? 'Work sample' : 'Skill note'} /></div>}
      {task && <div className="mt-2">{task.done ? <StatusPill status="Completed" /> : <span className={muted}>{task.minutes} min</span>}</div>}
      {entry && <p className={'mt-1 ' + muted}>{entry.day}</p>}
      {entry && <details className="mt-2">
        <summary className="min-h-11 cursor-pointer rounded-md py-3 text-sm font-semibold text-blue-900 focus-visible:outline-2 focus-visible:outline-blue-900 dark:text-blue-300 dark:focus-visible:outline-blue-300">Read entry</summary>
        <p className="wrap-break-word whitespace-pre-wrap text-sm leading-relaxed">{entry.text}</p>
      </details>}
      <div className="mt-4 flex flex-wrap gap-2">
        {['profile', 'job', 'round', 'task', 'entry', 'evidence'].includes(record.kind) && <Button className={secondary} onClick={() => onOpen(record)}>{record.kind === 'profile' ? 'Edit profile' : ['entry', 'evidence'].includes(record.kind) ? 'Edit ' + kind.label.toLowerCase() : 'Open ' + kind.label.toLowerCase()}</Button>}
        {record.kind === 'skill' && <><Button className={secondary} onClick={() => onEvidence(record.title)}>Add evidence</Button><div className="flex flex-wrap"><Button className={textAction} onClick={() => onDependencies(record.title)}>Prerequisites</Button><Button className={textAction} onClick={() => onMerge(record.title)}>Merge skill</Button></div></>}
        {evidence && safeUrl(evidence.url) && <a href={safeUrl(evidence.url)} target="_blank" rel="noreferrer" className={secondary}>Open work sample</a>}
      </div>
      {!!related.length && <div className="mt-6">
        <h3 className="text-sm font-bold">Connections</h3>
        <ul className="mt-1 max-h-64 overflow-auto">{related.map(({ item, label }) => <li key={item.key + label}>
          <Button onClick={() => onSelect(item.key)} className="grid w-full gap-0.5 rounded-lg px-2 py-2 text-left hover:bg-stone-100 dark:hover:bg-stone-800">
            <span className="line-clamp-2 text-sm font-semibold">{item.title}</span>
            <span className="text-xs text-stone-600 dark:text-stone-400">{label}</span>
          </Button>
        </li>)}</ul>
      </div>}
    </section>
  </div>
}
