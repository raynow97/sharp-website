create index if not exists payments_user_id_idx on public.payments (user_id, created_at desc);
