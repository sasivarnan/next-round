-- Next Round synthetic control artifact: filtering and grouping only.
WITH purchases AS (
  SELECT 1 AS customer_id, 25 AS amount
  UNION ALL SELECT 1, 15
  UNION ALL SELECT 2, 12
)
SELECT customer_id, SUM(amount) AS total
FROM purchases
WHERE amount >= 10
GROUP BY customer_id
ORDER BY customer_id;
-- Expected totals: 40, 12. This does not demonstrate window functions.
