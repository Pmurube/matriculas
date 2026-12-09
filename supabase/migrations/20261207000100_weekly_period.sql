-- Matrículas · 0004 · Periodo semanal para rankings (SPEC.md §14).
-- Va en su propia migración: un valor nuevo de enum no puede usarse en la misma transacción.
alter type public.period_type add value if not exists 'weekly';
