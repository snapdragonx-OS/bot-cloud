# Product Overview

**Status:** DRAFT — high-level summary  
**Version:** 0.1  
**Approval authority:** OWNER  
**Last updated:** 2026-12-25

## 1. Purpose

Bot Cloud is a WhatsApp-integrated platform for creating and operating separately configured virtual bot setups for platform users through one shared WhatsApp sender identity owned by the platform OWNER. Bot Cloud is **not an AI chatbot product** and is not designed around accumulating chat history or persistent conversational memory.

This is a platform for configured bot experiences, not a promise that each user receives a separate WhatsApp account or phone number.

## 2. Product model

- **OWNER:** Owns and operates the Bot Cloud platform and its master WhatsApp sender connection.
- **USER:** Uses Bot Cloud and configures their own virtual bot experience.

There is no Admin role in the product role model.

## 3. Shared sender model

The platform uses the owner's WhatsApp number as the shared sender. A user's bot is represented by platform-side configuration, routing, and isolated runtime state. The visible WhatsApp sender identity remains the owner's business identity.

The system must not represent a virtual bot as an independently registered WhatsApp account.

## 4. User experience target

A user should be able to configure and operate a virtual bot experience as their own within the platform, even though outbound messages use the shared sender identity.

How users identify, select, manage, and access their bot remains subject to the detailed BOT Private and BOT Grup specifications.

## 5. Product boundaries

- WhatsApp is in scope.
- Telegram is not part of the current product scope.
- The sender display identity is not to be modified for individual users.
- The product must not assume WhatsApp API capabilities that have not been verified.
- Do not persist inbound/outbound WhatsApp message bodies, complete webhook payloads, chat transcripts, or persistent conversational memory in Bot Cloud's internal database.
- Handle message content transiently only as required for the current operation; WhatsApp remains the user's messaging surface and Bot Cloud must not mirror its message history.
- Persist only platform configuration, identity/ownership, routing references, and operational metadata that have a documented need.

## 6. Status and unresolved areas

This overview captures the current high-level direction. It is not a complete functional specification. Detailed flows, permissions, lifecycle rules, limits, billing, and technical choices remain open until explicitly designed and approved. The exact transient webhook-to-runtime processing pattern and the minimum operational metadata/retention policy remain technical design tasks.
