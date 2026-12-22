# Fast2SMS WhatsApp setup

1. Finish or cancel old WAHA queues and stop any separate workers before switching. Legacy drafts and queued messages have no approved template snapshot and cannot be sent by this version. Check history before recreating a campaign.
2. Apply any outstanding Supabase migrations in order through 0011_payment_receipts.sql. Existing installations on 0009 need 0010 and 0011. These preserve history and snapshot message values. Deploy the app and database changes together.
3. Keep the existing Supabase settings and SEND_DELAY_MS. Fill the following values in .env.local and your hosting environment. Restart or redeploy. The old WAHA settings are unused.
4. Run node --env-file=.env.local scripts/check-queue-env.mjs and check Settings. These validate configuration locally. Test one opted-in number you control and verify the actual text and payment destination before any bulk campaign.

| Server setting | Value |
| --- | --- |
| FAST2SMS_API_KEY | Fast2SMS API key, kept on the server |
| FAST2SMS_PHONE_NUMBER_ID | WhatsApp Manager WABA Phone Number ID for the sending number |
| FAST2SMS_PAYMENT_MESSAGE_ID | Numeric Fast2SMS Message ID for the bold Tamil reminder |
| FAST2SMS_PLAIN_MESSAGE_ID | Distinct numeric ID for the plain Tamil reminder |
| FAST2SMS_RECEIPT_MESSAGE_ID | Numeric ID for the English payment confirmation |
| GPAY_NUMBER | Business GPay mobile number |
| PAYMENT_LINK | Shared HTTPS payment URL |

The [Simple API](https://docs.fast2sms.com/reference/send-template-message) takes the Message ID and pipe-separated variables. The two older reminder previews use the customer name, unpaid amount without the rupee sign, GPay number and payment URL in that order. Indian mobile numbers are sent as ten digits. Use a payment link that works for all recipients. The app does not generate individual invoices.

## Tamil payment request (51984)

Choose payment_request under Unpaid bills. Its three values are customer name, balance and GPay number. Fast2SMS supplies the approved Open payment link button, registered as https://paypakka.com/download. No fourth body value is sent.

Settings → Default image lets an operator replace the banner. Supabase Storage uses a private payment-request-headers bucket (JPEG/PNG, 3 MB) and a 51984 folder. Create this bucket before the first upload on a new project. Each campaign keeps the image version selected at creation. The worker generates temporary signed URLs at dispatch. Keep earlier files while their campaigns are pending.

## Sending receipts and reminders

The English receipt uses Message ID 51981. The two older Tamil reminders remain locked during review. Keep FAST2SMS_PAYMENT_APPROVED and FAST2SMS_PLAIN_APPROVED false until the corresponding template is approved. After confirmation, enter that template's numeric Message ID and set only its approval flag to true, then restart or redeploy. The app does not automatically unlock a template.

The older reminders use the same four values. Choose one in Unpaid bills. The supplied PayPakka link opens its Google Play listing. Confirm both template IDs have four variables in the approved order. If the plain version is only a preview of the bold one, leave FAST2SMS_PLAIN_MESSAGE_ID blank and use the bold version.

To send the English confirmation, open customer messaging, choose English payment receipt (51981), select one customer, enter the amount actually received and verify the preview. The receipt has one amount variable. This action sends a message only and leaves billing records unchanged.

## Optional additional templates

Set FAST2SMS_EXTRA_TEMPLATES to a JSON array. The following examples are illustrative only. Replace both IDs and bodies with the approved versions. In .env.local wrap the array in single quotes. In a hosting settings form paste the JSON only.

    FAST2SMS_EXTRA_TEMPLATES='[{"id":"12345","label":"Service update","unpaid":false,"body":"Hello {{name}}, service is interrupted in {{area}}."},{"id":"12346","label":"Restored","unpaid":false,"body":"Service is restored in {{area}}."}]'

Replace each numbered placeholder with its corresponding field in order. Supported fields are {{name}}, {{area}}, {{amount}}, {{gpay}} and {{link}}. Use JSON \n for a line break. Set unpaid to true for a reminder using an unpaid list, false for customer and area messages. Only unpaid campaigns have an amount. Each placeholder occurrence supplies one variable. The actual delivered wording comes from Fast2SMS. Keep these previews synchronized with the approved templates. Extra templates support text bodies with sequential variables. Media headers and dynamic buttons need separate mappings.

## Queue and delivery reports

Keep an authenticated tab open for automatic continuation. The optional single-batch worker uses npm run worker. An external scheduler may POST {} to /api/queue/process using Authorization Bearer with a separate QUEUE_SECRET. Unset secrets disable external access.

For delivery and read updates, generate a random FAST2SMS_WEBHOOK_SECRET and configure a [Fast2SMS Standard Webhook](https://docs.fast2sms.com/reference/whatsapp-webhook) for WhatsApp delivery updates using POST and JSON. Use https://YOUR_DOMAIN/api/fast2sms/webhook?token=YOUR_RANDOM_SECRET and include request_id, phone_number_id and status in the JSON body. Protect the URL and redact query strings in logs. Use a separate secret from the API key. Without this webhook, Sent means provider acceptance. Reconcile Unknown messages in Fast2SMS before resending.
