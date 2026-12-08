# pagespeed-cwv-monitor-examples

Examples for calling the [PageSpeed Insights & Core Web Vitals Monitor](https://apify.com/duongtuanvu1111/pagespeed-cwv-monitor) Apify actor from curl, Python, JavaScript, n8n, Make, Zapier and GitHub Actions.

The actor runs Google PageSpeed Insights for a list of URLs or a sitemap, on mobile and desktop, and returns Lighthouse scores, lab metrics and real-user Core Web Vitals (CrUX) per URL. It keeps history between runs, so every row also carries the previous values, the change (`deltas`), a plain-English `regressions` list and a `hasRegression` flag. Filter on `hasRegression` to get alerts only when a page got slower.

This repo contains examples only, not the actor's source code.

## What you need

- An Apify account and API token: https://console.apify.com/settings/integrations
- Your own free Google PageSpeed Insights API key (starts with `AIza`, no credit card): https://developers.google.com/speed/docs/insights/v5/get-started , button **Get a Key**. Without a key the actor makes one attempt on Google's shared keyless quota, which is almost always used up, and returns one `status: "error"` row explaining how to add a key.

Never commit either value. All examples read them from the environment:

```bash
export APIFY_TOKEN=...
export PSI_API_KEY=...
```

## Quick start

```bash
# curl + jq, synchronous (waits up to 300 s, about 40 checks)
./examples/curl.sh

# Python
pip install "apify-client>=3"
python examples/python_example.py

# JavaScript (Node 18+)
npm install apify-client
node examples/javascript_example.mjs
```

The Python and JavaScript examples exit with code 1 when any row has `hasRegression: true`, so you can use them as a CI gate.

## Input

```json
{
  "urls": ["https://example.com", "https://web.dev"],
  "sitemapUrls": [],
  "maxUrls": 100,
  "strategy": "both",
  "categories": ["performance", "accessibility", "best-practices", "seo"],
  "scoreDropThreshold": 10,
  "maxConcurrency": 4,
  "googleApiKey": "YOUR_PSI_API_KEY"
}
```

## Output fields you will use most

| Field | Meaning |
|---|---|
| `url`, `strategy`, `status`, `error` | Which page, which device, `ok` or `error` and why |
| `scores` | Lighthouse 0-100: `performance`, `accessibility`, `bestPractices`, `seo` |
| `lab`, `labRatings` | LCP, FCP, TBT, CLS, Speed Index, TTI; ratings good / needs-improvement / poor |
| `fieldUrl`, `fieldOrigin` | Real-user CrUX data (LCP, INP, CLS, FCP, TTFB, overall FAST / AVERAGE / SLOW); `null` without enough traffic |
| `previous`, `deltas` | Last successful snapshot and the change per score and metric (from the second run on) |
| `regressions`, `hasRegression` | What got worse, in plain English, and a boolean to filter on |

The key-value store record `OUTPUT` of each run has a summary: counts and the list of regressed URLs.

## Contents

- `examples/curl.sh`: synchronous run with curl, table printed with jq.
- `examples/python_example.py`: `apify-client` for Python.
- `examples/javascript_example.mjs`: `apify-client` for Node.js.
- `n8n/workflow.json`: daily Schedule Trigger, HTTP Request, IF `hasRegression`, Slack message. Import it in n8n with **Import from File**.
- `INTEGRATION.md`: step-by-step for n8n, Make, Zapier and webhooks, Google Sheets and GitHub Actions.

## Pricing

$4.00 per 1,000 results (one result is one URL on one device), lower on Apify Silver and Gold plans. See the [store page](https://apify.com/duongtuanvu1111/pagespeed-cwv-monitor) for details.

## Links

- Actor: https://apify.com/duongtuanvu1111/pagespeed-cwv-monitor
- Actor ID for the API: `duongtuanvu1111~pagespeed-cwv-monitor`
- Apify API docs: https://docs.apify.com/api/v2
