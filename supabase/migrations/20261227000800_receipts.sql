-- Pictures of GCash receipts. The bucket is private and has no policies, so only our server's secret
-- key reaches it. Staff open a picture through a link that our server makes for them.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('receipts', 'receipts', false, 2097152, '{image/jpeg,image/png,image/webp}');

-- Receipts whose day of play was 30 days ago, and pictures that were added but never sent for a day. A part
-- at a time, sent receipts first, so a flood of junk never keeps a customer's receipt here longer.
create function receipts_to_delete() returns table (path text)
language sql stable security definer set search_path = public, extensions, pg_temp as $$
  (select receipt_path from bookings
    where receipt_path is not null and play_date <= (now() at time zone 'Asia/Manila')::date - 30 limit 200)
  union all
  (select o.name from storage.objects o
    where o.bucket_id = 'receipts' and o.created_at < now() - interval '1 day'
      and not exists (select 1 from bookings b where b.receipt_path = o.name) limit 200);
$$;

-- After the pictures are gone. The reference numbers stay.
create function forget_receipts(p_paths text[]) returns void
language sql security definer set search_path = public, extensions, pg_temp as $$
  update bookings set receipt_path = null where receipt_path = any (p_paths);
$$;

grant execute on function receipts_to_delete(), forget_receipts(text[]) to service_role;
