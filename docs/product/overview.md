# Product Overview

**Status:** DRAFT — high-level product model  
**Version:** 0.2  
**Approval authority:** OWNER  
**Last updated:** 2026-12-25

## 1. Product summary

Bot Cloud is a WhatsApp-integrated platform for creating and operating separately configured virtual bot setups for platform users through one dedicated platform-wide Master Bot WhatsApp Business Number connected to Meta Cloud API. The OWNER uses a separate personal WhatsApp number/account to identify themselves and operate the Master Bot. Bot Cloud is **not an AI chatbot product** and is not designed around accumulating chat history or persistent conversational memory.

This is a platform for configured bot experiences, not a promise that each user receives a separate WhatsApp account or phone number.

## 2. Product model

- **OWNER:** Owns and operates the Bot Cloud platform, controls the Meta Business Portfolio/WABA and Master Bot integration, and uses a separate personal WhatsApp identity to contact and operate the Master Bot.
- **USER:** Uses Bot Cloud and configures their own virtual bot experience through WhatsApp.

## 3. Master sender and OWNER identity model

The platform uses one dedicated Master Bot WhatsApp Business Number connected through Meta's official Cloud API. This number is the shared sender for all Bot Cloud outbound messages and the WhatsApp entry point used by OWNER and USER.

The OWNER's personal WhatsApp number/account is a separate identity. The OWNER contacts the Master Bot from that personal account to perform OWNER-authorized operations. The personal number is not registered as the platform's Cloud API sender and is not the number recipients see on Bot Cloud outbound messages.

A user's virtual bot is represented by platform-side configuration, routing, and isolated runtime context. The system must not represent a virtual bot as an independently registered WhatsApp account or number.

## 4. User experience target

A user should be able to configure and operate a virtual bot experience as their own within the platform, even though outbound messages use the shared Master Bot sender identity.

How users identify, select, manage, and access their bot remains subject to the detailed BOT Private and BOT Grup specifications.

## 5. Scope boundaries

- WhatsApp is in scope.
- Telegram is not part of the current product scope.
- The shared outbound sender is the dedicated Master Bot WhatsApp Business Number, not the OWNER's personal WhatsApp number.
- The product must not assume WhatsApp API capabilities that have not been verified.
- Do not persist inbound/outbound WhatsApp message bodies, complete webhook payloads, chat transcripts, or persistent conversational memory in Bot Cloud's internal database.
- Handle message content transiently only as required for the current operation; WhatsApp remains the user's messaging surface and Bot Cloud must not mirror its message history.
- Persist only platform configuration, identity/ownership, routing references, and operational metadata that have a documented need.

## 6. Status and unresolved areas

The high-level two-number WhatsApp model is approved. Detailed USER onboarding, OWNER bootstrap/recovery, BOT Private and BOT Grup behavior, routing, permissions, and feature scope remain subject to separate discovery and approval.
