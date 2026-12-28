# Master Bot WhatsApp Pairing Test

The former pairing-only procedure is superseded by the **Real WhatsApp Integration Test Runbook** in this directory.

Use that runbook as the sole procedure for local environment setup, preflight, non-production database migration, QR or pairing-code flow, connected-account identity verification, encrypted auth-state migration, API health/readiness checks, OWNER-led real WhatsApp tests, and stop conditions.

The current harness refuses production mode, requires the configured MASTER_BOT_WHATSAPP_NUMBER, verifies the connected account before reporting success, and displays only a masked number. It temporarily stores the pairing state locally so the API can migrate it into encrypted database-backed auth state. Never share or commit QR codes, pairing codes, auth-state files, encryption keys, or connection strings.
