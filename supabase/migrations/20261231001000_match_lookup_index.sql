-- Nothing reads all of a user's matches in score order: the recommended list has its own partial
-- index. While table statistics are stale, just after a first scoring run, the planner could pick
-- this index for one-job lookups and rescan every row of the user each time.
drop index public.job_matches_score_idx;
