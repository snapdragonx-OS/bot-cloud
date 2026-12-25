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

Recommended positioning:

**BOT Private — a personal AI assistant inside WhatsApp.**

The assistant should help a USER handle personal information and everyday tasks through a familiar chat interface. Its capabilities should be modular so that features can be introduced and improved independently.

## 3. Proposed core features

| Proposal | Feature | User value | Suggested priority |
|---|---|---|---|
| PF-01 | AI Personal Assistant | Ask questions, explain topics, brainstorm, plan, and get help with everyday tasks. | Foundation |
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

## 5. Suggested MVP composition

The following is a recommendation for discussion, not an approved MVP:

1. **AI Personal Assistant** as the main interaction experience.
2. **Smart Notes** for explicit save, list, search, and delete actions.
3. **Basic Tasks and Reminders** for one-time tasks and due dates.
4. **User-Controlled Memory** for explicitly selected personalization data.

This combination provides an immediately useful personal assistant while establishing the foundations for later features. A reminder system that sends outbound messages proactively also needs provider-policy and delivery-window design before implementation.

## 6. Product and privacy principles to consider

- Do not treat every message as something that should be permanently remembered.
- Separate full conversation history from explicitly saved notes and selected personal-memory items.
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
- **Next step:** OWNER selects one proposed feature for detailed discovery and specification.
- **Implementation status:** NOT STARTED.
