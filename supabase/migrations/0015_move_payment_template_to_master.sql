alter table public.message_template_master drop constraint message_template_master_id_check;
alter table public.message_template_master add constraint message_template_master_id_check check (id ~ '^[1-9][0-9]*$');

insert into public.message_template_master (id,label,body,unpaid,active)
values ('51984','Tamil payment request (payment_request)',
 $message$அன்பார்ந்த {{name}}, உங்கள் கேபிள் டிவி நிலுவைக் கட்டணம் ₹{{amount}} ஆகும். தயவுசெய்து கட்டணத்தைச் செலுத்தவும்.

GPay: {{gpay}}

பணம் செலுத்தியிருந்தால், இந்தச் செய்தியைப் புறக்கணிக்கவும். நன்றி! 🙏$message$,
 true,true)
on conflict (id) do nothing;
