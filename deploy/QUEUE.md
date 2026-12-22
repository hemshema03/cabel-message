# Fast2SMS WhatsApp setup

1. Finish or cancel old WAHA queues and stop any separate workers before switching. Legacy drafts and queued messages have no approved template snapshot and cannot be sent by this version. Check history before recreating a campaign.
2. Apply outstanding Supabase migrations in order through 0012_edit_profile_balance.sql. These preserve history, snapshot message values, and support editing an outstanding amount in the customer popup. Deploy the app and database changes together.
3. Keep the existing Supabase settings and SEND_DELAY_MS. Fill the following values in .env.local and your hosting environment. Restart or redeploy. The old WAHA settings are unused.
4. Run node --env-file=.env.local scripts/check-queue-env.mjs and check Settings. These validate configuration locally. Test one opted-in number you control and verify the actual text and payment destination before any bulk campaign.

| Server setting | Value |
| --- | --- |
| FAST2SMS_API_KEY | Fast2SMS API key, kept on the server |
| FAST2SMS_PHONE_NUMBER_ID | WhatsApp Manager WABA Phone Number ID for the sending number |
| FAST2SMS_RECEIPT_MESSAGE_ID | Numeric ID for the English payment confirmation |
| GPAY_NUMBER | Business GPay mobile number |
| PAYMENT_LINK | Shared HTTPS payment URL |

Operators can update the GPay number and HTTPS payment link in Settings. Saved values are stored in the private Supabase Storage bucket `payment-settings` and override the environment defaults. The service role creates the bucket on the first save. Existing campaigns are checked against the current details and may require recreation after a change.

The [Simple API](https://docs.fast2sms.com/reference/send-template-message) takes the Message ID and pipe-separated variables. The two older reminder previews use the customer name, unpaid amount without the rupee sign, GPay number and payment URL in that order. Indian mobile numbers are sent as ten digits. Use a payment link that works for all recipients. The app does not generate individual invoices.

## Tamil payment request (51984)

Choose payment_request under Unpaid bills. Its three values are customer name, balance and GPay number. The payment button receives PAYMENT_LINK separately from the body variables. Verify the configured link before sending.

Settings → Default image lets an operator replace the banner. Supabase Storage uses a private payment-request-headers bucket (JPEG/PNG, 3 MB) and a 51984 folder. Create this bucket before the first upload on a new project. Each campaign keeps the image version selected at creation. The worker generates temporary signed URLs at dispatch. Keep earlier files while their campaigns are pending.

## Sending reminders




## Optional additional templates

Set FAST2SMS_EXTRA_TEMPLATES to a JSON array. The following examples are illustrative only. Replace both IDs and bodies with the approved versions. In .env.local wrap the array in single quotes. In a hosting settings form paste the JSON only.

    FAST2SMS_EXTRA_TEMPLATES='[{"id":"12345","label":"Service update","unpaid":false,"body":"Hello {{name}}, service is interrupted in {{area}}."},{"id":"12346","label":"Restored","unpaid":false,"body":"Service is restored in {{area}}."}]'

Replace each numbered placeholder with its corresponding field in order. Supported fields are {{name}}, {{area}}, {{amount}}, {{gpay}} and {{link}}. Use JSON \n for a line break. Set unpaid to true for a reminder using an unpaid list, false for customer and area messages. Only unpaid campaigns have an amount. Each placeholder occurrence supplies one variable. The actual delivered wording comes from Fast2SMS. Keep these previews synchronized with the approved templates. Extra templates support text bodies with sequential variables. Media headers and dynamic buttons need separate mappings.

## Queue and delivery reports

Keep an authenticated tab open for automatic continuation. The optional single-batch worker uses npm run worker. An external scheduler may POST {} to /api/queue/process using Authorization Bearer with a separate QUEUE_SECRET. Unset secrets disable external access.

For delivery and read updates, generate a random FAST2SMS_WEBHOOK_SECRET and configure a [Fast2SMS Standard Webhook](https://docs.fast2sms.com/reference/whatsapp-webhook) for WhatsApp delivery updates using POST and JSON. Use https://YOUR_DOMAIN/api/fast2sms/webhook?token=YOUR_RANDOM_SECRET and include request_id, phone_number_id and status in the JSON body. Protect the URL and redact query strings in logs. Use a separate secret from the API key. Without this webhook, Sent means provider acceptance. Reconcile Unknown messages in Fast2SMS before resending.
