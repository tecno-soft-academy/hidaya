# Route B — زناد بديل لو مجدول جيت‌هاب ما اشتغلش

الملفات دي **مش منشورة** ومش مربوطة بالـ workflow الحالي. موجودة بس عشان لو اتقرر ننقل الزناد، يبقى جاهز.

- `adhan-trigger.mjs`: Cloudflare Worker فيه `scheduled()` بينادي `workflow_dispatch` بتاع `adhan-push.yml`.
- `wrangler.toml`: cron كل ٥ دقايق.

**ليه الزناد بس ومش إرسال الإشعار؟** لأن منطق الإرسال (مفاتيح VAPID، الاشتراك، وحجز «اتبعت خلاص») كله في الريبو وأسرار جيت‌هاب. الـ Worker لو بعت بنفسه هيحتاج نسخة من المفاتيح والاشتراك ومكتبة تشفير Web Push، وده تكرار لمكانين. الزناد بيخلي المصدر واحد.

## التشغيل (لو اتقرر)

```
npm i -g wrangler
cd worker
wrangler secret put GH_TOKEN     # fine-grained PAT: Actions = write على tecno-soft-academy/hidaya
wrangler deploy
```

بعد كده يتقفل الـ cron بتاع جيت‌هاب (نشيل بلوك `schedule` من الـ workflow) عشان ما يبقاش فيه زنادين.

## بديل من غير حساب جديد

لو ما ينفعش حساب Cloudflare: الحساب الموجود عنده Supabase ينفع برضه، بـ `pg_cron` + `pg_net` كل دقيقة/٥ دقايق بينادوا نفس الـ API، من غير كارت. الفرق إن ده شغل SQL جوه مشروع Supabase بدل Worker.
