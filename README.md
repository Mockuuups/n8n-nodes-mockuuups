# n8n-nodes-mockuuups

Official [n8n](https://n8n.io) community node for [Mockuuups Studio](https://mockuuups.studio/api/) — automatically render realistic mockups from images, binary files, or live website screenshots.

## Installation

In n8n, go to **Settings → Community Nodes → Install** and enter:

```
n8n-nodes-mockuuups
```

## Credentials

- **API Key (`Mockuuups Studio API`)** — recommended for self-hosted n8n. Create an API key in your [Mockuuups Developer Dashboard](https://mockuuups.studio/developers/) (new developer accounts include 50 free trial credits).
- **OAuth2 (`Mockuuups Studio OAuth2 API`)** — supported for managed OAuth setups (e.g., n8n Cloud).

## Operations

- **Render**
  - **Render Mockup** — pick any mockup template via live search (or ID), supply an Image URL, Website Screenshot (+1 credit), Upload ID, or incoming Binary File (auto-uploaded in one step), and output either hosted CDN URLs or a direct Binary File download. Defaults to Standard 1000px (1 credit, works on all plans).
  - **Get** — retrieve status and CDN URLs for an existing render by ID.
  - **Get Many** — list recent renders, optionally filtered by state or metadata tag.
- **Mockup**
  - **Search** — search Mockuuups' library by keyword and/or device slug.
  - **Get** — fetch full details and dimensions for a mockup by ID.
  - **List Devices** — list available device slugs.
- **Upload**
  - **Upload Image** — upload a binary image (PNG, JPEG, WebP, AVIF up to 25 MB) and reuse the returned `upl_...` ID across multiple renders for 24 hours.
- **Account**
  - **Get** — inspect your developer account, plan, and remaining credits.

This node also sets `usableAsTool: true`, so it can be attached directly to n8n AI Agent workflows.

## Resources

- [Mockuuups Studio API](https://mockuuups.studio/api/)
- [API Reference](https://mockuuups.studio/api/docs/)
- [Developer Dashboard](https://mockuuups.studio/developers/)
