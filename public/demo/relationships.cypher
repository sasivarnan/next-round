MATCH (a:Record)-[r:RELATED]->(b:Record) RETURN a.key, b.key, r.kind ORDER BY a.key, b.key, r.kind
