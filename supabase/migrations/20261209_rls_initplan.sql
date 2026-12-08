-- Fix "Auth RLS Initialization Plan": evaluate auth.uid() once per query, not once per row.
alter policy "own profile read" on public.profiles using ((select auth.uid()) = id);
alter policy "own profile update" on public.profiles using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
alter policy "own rows" on public.progress using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
alter policy "own rows" on public.days using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
alter policy "own rows" on public.cards using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
alter policy "own payments read" on public.payments using ((select auth.uid()) = user_id);
