/** A synthetic EXPLAIN (ANALYZE, BUFFERS) output with the usual suspects: a big Seq Scan, a bad estimate and a sort on disk. */
export const EXPLAIN_SAMPLE = `                                                          QUERY PLAN
------------------------------------------------------------------------------------------------------------------------------
 Limit  (cost=48211.40..48211.45 rows=20 width=48) (actual time=812.300..812.310 rows=20 loops=1)
   Buffers: shared hit=1204 read=9811, temp read=2210 written=2215
   ->  Sort  (cost=48211.40..48336.40 rows=50000 width=48) (actual time=812.298..812.302 rows=20 loops=1)
         Sort Key: (sum(o.total)) DESC
         Sort Method: external merge  Disk: 17680kB
         ->  HashAggregate  (cost=44211.00..44711.00 rows=50000 width=48) (actual time=690.120..760.885 rows=48211 loops=1)
               Group Key: c.id
               ->  Hash Join  (cost=1512.00..39211.00 rows=1000 width=24) (actual time=12.410..512.774 rows=981204 loops=1)
                     Hash Cond: (o.customer_id = c.id)
                     ->  Seq Scan on orders o  (cost=0.00..34511.00 rows=1000 width=16) (actual time=0.031..301.528 rows=981204 loops=1)
                           Filter: ((status)::text = 'paid'::text)
                           Rows Removed by Filter: 1018796
                     ->  Hash  (cost=887.00..887.00 rows=50000 width=12) (actual time=12.201..12.202 rows=50000 loops=1)
                           Buckets: 65536  Batches: 1  Memory Usage: 2661kB
                           ->  Index Only Scan using customers_pkey on customers c  (cost=0.29..887.00 rows=50000 width=12) (actual time=0.020..5.917 rows=50000 loops=1)
                                 Heap Fetches: 0
 Planning Time: 0.412 ms
 Execution Time: 815.903 ms
(18 rows)`;
