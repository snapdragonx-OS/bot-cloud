# Product Overview

**Status:** DRAFT — high-level summary  
**Version:** 0.1  
**Approval authority:** OWNER  
**Last updated:** 2026-12-25

## 1. Purpose

Bot Cloud is a WhatsApp-focused platform for creating and operating virtual bot experiences. It is intended to give each platform user a separately configured bot experience while the platform operates through a shared WhatsApp sender identity owned by the platform owner.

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
- Data collection and retention must be minimized and justified by a documented requirement.

## 6. Status and unresolved areas

This overview captures the current high-level direction. It is not a complete functional specification. Detailed flows, permissions, lifecycle rules, limits, billing, and technical choices remain open until explicitly designed and approved.
