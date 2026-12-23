# Real Estate AI — Frontend Demo

A Next.js 14 + TypeScript + Tailwind CSS frontend for a real-estate AI lead assistant demonstration.

## Stack
- Next.js 14 (App Router)
- React 18
- TypeScript
- Tailwind CSS 3

## Run locally
```bash
npm install
npm run dev
```

## Current demo scope
This repository currently contains the frontend demonstration with sample property and lead data, a simulated AI assistant conversation, lead creation, and viewing-request approval interactions.

The app is intentionally frontend-only at this stage. It does not yet connect to Notion, Google Gemini, Make.com, Gmail, WhatsApp, or Google Calendar. Demo data is held in browser memory and resets on refresh.

## Planned implementation
1. Deploy frontend to Vercel.
2. Create Notion CRM databases and application records.
3. Add secure server-side integrations to Notion and Gemini.
4. Implement Make.com automation scenarios, calendar availability, human approval, and notifications.
5. Test the complete lead-to-viewing workflow.
