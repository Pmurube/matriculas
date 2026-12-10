-- Matrículas · 0006 · Los ids de trofeo pueden llevar números (kilometro_100, racha_3, top10_liga…).
alter table public.achievements drop constraint if exists achievements_slug;
alter table public.achievements add constraint achievements_slug check (id ~ '^[a-z0-9_]+$');