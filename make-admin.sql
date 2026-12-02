-- Make your own account the administrator.
-- 1. Sign up on the website first, with your own email.
-- 2. Check below that exactly one account has that email and that it is yours.
-- 3. Run this in Supabase: SQL Editor > New query > paste > Run.
insert into public.admins (user_id)
select id from auth.users where lower(email) = lower('c.driver@inlingua.edu.sg')
on conflict do nothing;

select u.email, u.created_at from public.admins a join auth.users u on u.id = a.user_id;
