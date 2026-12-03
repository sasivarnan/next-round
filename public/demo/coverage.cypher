MATCH (job:Record {kind: 'job'})-[r:RELATED {kind: 'requires'}]->(s:Record {kind: 'skill'})
OPTIONAL MATCH (proof:Record {kind: 'evidence'})-[:RELATED {kind: 'demonstrates'}]->(s)
WITH job, s, count(DISTINCT proof) AS evidence
OPTIONAL MATCH (note:Record {kind: 'evidence'})-[:RELATED {kind: 'notes'}]->(s)
RETURN job.key, s.title, evidence, count(DISTINCT note)
ORDER BY job.key, s.title
