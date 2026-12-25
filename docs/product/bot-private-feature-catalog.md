# BOT Private — Proposed Feature Catalog

**Document ID:** PROPOSAL-BOT-PRIVATE-FEATURES-001  
**Status:** DRAFT — recommendations only, not approved scope  
**Version:** 0.1  
**Owner / approval authority:** OWNER  
**Created:** 2026-12-25  
**Last updated:** 2026-12-25  
**Related product decision:** PD-009  
**Canonical concept:** [BOT Private Specification](bot-private.md)

## 1. Purpose

This document records feature recommendations for BOT Private, based on the approved direction that BOT Private is intended for personal use by the USER who configures it.

The ideas below are proposals for OWNER consideration. They are not approved requirements, delivery commitments, or a final product roadmap. The OWNER may accept, reject, combine, rename, reorder, or defer any proposal.

## 2. Product direction

**No BOT Private product positioning or feature set is approved yet.**

The previous recommendation to position BOT Private as a personal AI assistant inside WhatsApp is withdrawn. It conflicts with the OWNER's clarification in PD-010 that Bot Cloud is not an AI chatbot product. Revisit the product direction only after the Foundation Readiness Gate; do not treat this catalogue as an instruction to build a chat-first assistant.

## 3. Proposed core features

| Proposal | Feature | User value | Suggested priority |
|---|---|---|---|
| PF-01 | AI Personal Assistant | Ask questions, explain topics, brainstorm, plan, and get help with everyday tasks. | Withdrawn — conflicts with PD-010 |
| PF-02 | Smart Notes and Personal Knowledge | Explicitly save notes, ideas, links, and useful information; search and retrieve saved items. | High |
| PF-03 | Smart Reminder and Task Manager | Create tasks and reminders using natural language; track due dates and completion. | High |
| PF-04 | User-Controlled Personal Memory | Save selected preferences or facts for personalization, with controls to view, change, and delete them. | High |
| PF-05 | Daily Briefing | Receive a daily summary of tasks, reminders, and agenda items. | Medium |
| PF-06 | Writing and Translation Assistant | Draft, rewrite, summarize, translate, and adjust text tone. | Medium |
| PF-07 | Voice and Media Assistant | Transcribe voice messages, summarize audio, and interpret supported images or documents. | Medium |
| PF-08 | Habit and Goal Tracker | Track recurring habits, goals, progress, and check-ins. | Medium |

## 4. Proposed advanced features

| Proposal | Feature | User value | Suggested priority |
|---|---|---|---|
| PF-09 | Document Assistant | Extract information from and summarize supported documents. | Later |
| PF-10 | Web Research | Search the web and provide sourced research summaries. | Later |
| PF-11 | Calendar Assistant | Create, review, and manage calendar events through an authorized integration. | Later |
| PF-12 | Expense Tracker | Record and summarize personal expenses. | Later |
| PF-13 | Learning Assistant | Support language learning, study plans, explanations, and practice. | Later |
| PF-14 | Custom Commands | Let a USER define reusable commands for frequent tasks. | Later |
| PF-15 | Personal Automation | Run approved actions based on schedules, conditions, or events. | Later |
| PF-16 | Workflow Builder | Let a USER compose multi-step personal workflows. | Later |

## 5. MVP status

The earlier suggested MVP composition is withdrawn because it was built around the now-rejected personal AI assistant positioning. **No MVP feature set or default feature priority is approved.** The OWNER will decide product scope after the Foundation Readiness Gate. All remaining entries in this catalogue are unapproved proposals only.

## 6. Product and privacy principles to consider

- Do not treat every message as something that should be permanently remembered.
- Do not persist WhatsApp conversation history or message transcripts. Any future, explicitly approved notes or preference data must be a separate product data category with its own purpose, access, and retention rules; it must not be derived by archiving chat messages.
- Give the USER clear controls to view, correct, and delete saved information.
- Explain when a feature needs external services, permissions, or additional data.
- Require confirmation before consequential external actions, purchases, messages to third parties, or destructive operations.
- Keep feature modules independently configurable where practical.
- Do not promise availability until its product behavior, data requirements, provider support, and acceptance criteria are defined.

## 7. WhatsApp interaction considerations

The WhatsApp Business Platform supports interactive message patterns such as reply buttons and list messages. Meta's documentation describes up to three reply buttons and up to ten list options. The same documentation states that list and reply-button interactive messages are limited to the 24-hour period after the user's last message; approved message templates are a separate mechanism for notifications outside that window.

WhatsApp Flows can support structured, multi-screen interactions. These patterns may help with menus, settings, task creation, and guided setup, but the exact use must be checked against the selected API, supported client platforms, and current provider requirements.

References:
- Meta, Interactive Messages: https://developers.facebook.com/docs/whatsapp/guides/interactive-messages
- Meta, Interactive Message Templates: https://developers.facebook.com/docs/whatsapp/api/messages/message-templates/interactive-message-templates

These platform features are interaction options, not product decisions. Do not assume every proposed feature must use buttons or Flows.

## 8. Discovery questions before selecting the first feature

1. Which of the proposed features creates the most immediate value for a USER?
2. What should the USER be able to do in the first release of that feature?
3. Should the feature be used entirely inside WhatsApp, or can it require a dashboard or external integration?
4. What information may the feature save, and what must remain temporary?
5. What should the feature never do without USER confirmation?
6. What observable result will prove that the feature works correctly?

## 9. Approval and next step

- **Approved feature proposals:** None yet.
- **Approved MVP feature set:** Not defined.
- **Next step:** After the Foundation Readiness Gate, OWNER defines the product direction and may select, reject, or replace any proposal before detailed discovery.
- **Implementation status:** NOT STARTED.
