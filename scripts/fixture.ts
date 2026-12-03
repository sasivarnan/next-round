import { applyWalkthrough, judgeDate, walkthroughSteps } from '../src/demo'
import { graphRows, readGraphLinks, readImpact, writeGraph } from '../src/graph'
import { fresh } from '../src/model'
import { readPrepPaths } from '../src/prep'

const initial = fresh(true, judgeDate)
const origin = 'http://localhost:5173'
const changed = walkthroughSteps.reduce((state, step) => applyWalkthrough(state, step, judgeDate, origin), initial)

process.stdout.write(JSON.stringify({
  before: graphRows(initial), after: graphRows(changed), today: judgeDate, writeGraph,
  prepQuery: readPrepPaths, coverageQuery: readImpact, linksQuery: readGraphLinks,
}))
