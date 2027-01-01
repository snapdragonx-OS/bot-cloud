> **SUPERSEDED PROCEDURE:** This pairing-only test is retained as historical reference. Use [Real WhatsApp Integration Test Runbook](real-whatsapp-trial-runbook.md) as the sole current procedure. The configured test-identity pairing/auth-state migration/restart scope is separately recorded as passed in the 2026-12-30 verification report; do not repeat it as an uncompleted task. Real-account end-to-end message verification remains a separate authorization gate.

# Master Bot WhatsApp Pairing Test

The former pairing-only procedure is superseded by the **Real WhatsApp Integration Test Runbook** in this directory.

Use that runbook as the sole procedure for local environment setup, preflight, non-production database migration, QR or pairing-code flow, connected-account identity verification, encrypted auth-state migration, API health/readiness checks, OWNER-led real WhatsApp tests, and stop conditions.

The current harness refuses production mode, requires the configured MASTER_BOT_WHATSAPP_NUMBER, verifies the connected account before reporting success, and displays only a masked number. It temporarily stores the pairing state locally so the API can migrate it into encrypted database-backed auth state. Never share or commit QR codes, pairing codes, auth-state files, encryption keys, or connection strings.
