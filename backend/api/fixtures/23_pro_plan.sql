-- user 0 has the Pro plan, which has no limit of JIGs
with pro as (insert into account (account_type, tier_override) values (0, 2) returning account_id)
insert into user_account (account_id, user_id, admin, verified)
select account_id, '1f241e1b-b537-493f-a230-075cb16315be', true, true from pro;
