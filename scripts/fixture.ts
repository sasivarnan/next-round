import { applyWalkthrough, judgeDate } from '../src/demo'
import { graphRows, readGraphLinks, readImpact, writeGraph } from '../src/graph'
import { fresh } from '../src/model'
import { readPrepPaths } from '../src/prep'

const initial = fresh(true, judgeDate)
const origin = 'http://localhost:5173'
const changed = applyWalkthrough(initial, 'sample', judgeDate, origin)
const rescheduled = {
  ...changed,
  rounds: changed.rounds.map(round => round.id === 'round-form-final' ? { ...round, date: judgeDate } : round),
}

process.stdout.write(JSON.stringify({
  before: graphRows(initial), after: graphRows(changed), rescheduled: graphRows(rescheduled), today: judgeDate, writeGraph,
  prepQuery: readPrepPaths, coverageQuery: readImpact, linksQuery: readGraphLinks,
}))
