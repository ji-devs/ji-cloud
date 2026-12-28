-- "Edit a copy with AI" now dispatches to more than Recraft (Gemini edits, Recraft generates):
-- a run's calls and their cost are no longer Recraft's alone. Each entry in `service_calls`
-- carries a `service` ("recraft" or "gemini"); entries without one are Recraft's.
alter table image_ai_run rename column recraft_calls to service_calls;
alter table image_ai_run rename column recraft_cost_micro_usd to service_cost_micro_usd;
