MATCH (task:Record {kind: 'task', ready: true})-[:RELATED {kind: 'practices'}]->(skill:Record {kind: 'skill'})
MATCH (job:Record {kind: 'job', active: true})-[:RELATED {kind: 'requires'}]->(required:Record {kind: 'skill'})
MATCH p = (required)-[:RELATED*0..5]->(skill)
WHERE all(edge IN relationships(p) WHERE edge.kind = 'builds-on')
OPTIONAL MATCH (feedback:Record {kind: 'round', hasFeedback: true})-[:RELATED {kind: 'next-step'}]->(task)
WHERE EXISTS { MATCH (feedback)-[:RELATED {kind: 'belongs-to'}]->(job) }
WITH task, job, required, skill, p, feedback
WHERE NOT EXISTS { MATCH (:Record {kind: 'evidence'})-[:RELATED {kind: 'demonstrates'}]->(required) }
   OR (feedback IS NOT NULL AND NOT EXISTS {
     MATCH (task)-[:RELATED {kind: 'produced'}]->(:Record {kind: 'evidence'})-[:RELATED {kind: 'demonstrates'}]->(skill)
   })
OPTIONAL MATCH (round:Record {kind: 'round', pending: true})-[:RELATED {kind: 'belongs-to'}]->(job)
WHERE round.date >= $today
WITH task, job, required, p, feedback, min(round.date) AS upcoming
RETURN task.key, job.key, required.title, [node IN nodes(p) | [node.key, node.title]], task.minutes, upcoming, feedback.key
