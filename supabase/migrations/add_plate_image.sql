-- A round photo of the dish, shown as the plate. Without one, the normal photo is shown with rounded corners.
alter table public.recipes add column if not exists plate_image text;
