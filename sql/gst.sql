-- GST collection MIS. Author: Chitrang.
-- Source: GSTN state-wise domestic collection, Rs crore.
-- total is CGST + SGST + IGST collected from taxpayers registered in the state.

SELECT month, ROUND(SUM(total), 2) AS domestic_cr
FROM collections
GROUP BY month
ORDER BY month;

SELECT state, ROUND(SUM(total), 2) AS domestic_cr
FROM collections
WHERE month = '2026-10'
GROUP BY state
ORDER BY domestic_cr DESC;
