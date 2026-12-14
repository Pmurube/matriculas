-- Matrículas · 0007 · Supabase bloquea DELETE sin WHERE desde la API: se añade "where true".
create or replace function public.refresh_consonant_patterns()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  delete from public.consonant_patterns where true;
  insert into public.consonant_patterns (pattern, solutions_count, updated_at)
  select w.pattern, count(*), now()
  from public.words w
  where w.status = 'active' and char_length(w.pattern) = 3
  group by w.pattern;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;
