MATCH (task:Record {kind: 'task'})-[:RELATED {kind: 'practices'}]->(skill:Record {kind: 'skill'})
WHERE task.ready = true OR task.practiced = true
MATCH (job:Record {kind: 'job', active: true})-[:RELATED {kind: 'requires'}]->(required:Record {kind: 'skill'})
MATCH p = (required)-[:RELATED*0..5]->(skill)
WHERE all(edge IN relationships(p) WHERE edge.kind = 'builds-on')
OPTIONAL MATCH (feedback:Record {kind: 'round', hasFeedback: true})-[:RELATED {kind: 'next-step'}]->(task)
WHERE EXISTS { MATCH (feedback)-[:RELATED {kind: 'belongs-to'}]->(job) }
  AND NOT EXISTS {
    MATCH (task)-[:RELATED {kind: 'produced'}]->(:Record {kind: 'evidence'})-[:RELATED {kind: 'demonstrates'}]->(skill)
  }
WITH task, job, required, skill, p, feedback
WHERE feedback IS NOT NULL OR (task.ready = true AND NOT EXISTS {
  MATCH (:Record {kind: 'evidence'})-[:RELATED {kind: 'demonstrates'}]->(required)
})
OPTIONAL MATCH (round:Record {kind: 'round', pending: true})-[:RELATED {kind: 'belongs-to'}]->(job)
WHERE round.date >= $today
WITH task, job, required, p, feedback, min(round.date) AS upcoming
RETURN task.key, job.key, required.title, [node IN nodes(p) | [node.key, node.title]], task.minutes, upcoming, feedback.key, task.practiced
