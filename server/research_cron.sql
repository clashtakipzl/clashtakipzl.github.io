-- Apply only after the edge function is deployed and arena.research_start has succeeded.
select cron.schedule('la-defenses-bb19','16 0,6,12,18 * * *','select arena.research_start(19)');
select cron.schedule('la-defenses-bb18','16 3,9,15,21 * * *','select arena.research_start(18)');
