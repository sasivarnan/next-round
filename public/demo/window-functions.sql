-- Next Round synthetic artifact. No real employer or customer data.
-- My practice explanation: PARTITION BY customer_id resets the running total for
-- each customer. ORDER BY purchased_on, purchase_id gives a repeatable sequence.
-- ROWS maps the frame to positions in that sequence, including the current row.
-- A plain GROUP BY would collapse each customer's rows; this keeps each purchase.
WITH purchases AS (
  SELECT 1 AS customer_id, 101 AS purchase_id, DATE '2026-11-18' AS purchased_on, 25 AS amount
  UNION ALL SELECT 1, 102, DATE '2026-11-18', 15
  UNION ALL SELECT 2, 201, DATE '2026-11-19', 12
)
SELECT customer_id, purchase_id, amount,
       SUM(amount) OVER (
         PARTITION BY customer_id
         ORDER BY purchased_on, purchase_id
         ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
       ) AS running_amount
FROM purchases
ORDER BY customer_id, purchase_id;
-- Expected running_amount: 25, 40, 12.
