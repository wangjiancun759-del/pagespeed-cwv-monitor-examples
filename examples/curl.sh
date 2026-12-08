#!/usr/bin/env bash
# Run the PageSpeed Insights & Core Web Vitals Monitor and print its dataset rows.
# Needs: APIFY_TOKEN (https://console.apify.com/settings/integrations)
#        PSI_API_KEY (free key: https://developers.google.com/speed/docs/insights/v5/get-started)
# The sync endpoint waits at most 300 s (about 40 checks); use python_example.py for bigger lists.
set -euo pipefail
: "${APIFY_TOKEN:?Set APIFY_TOKEN}"
: "${PSI_API_KEY:?Set PSI_API_KEY}"

curl -sS --fail-with-body -X POST \
  "https://api.apify.com/v2/acts/duongtuanvu1111~pagespeed-cwv-monitor/run-sync-get-dataset-items" \
  -H "Authorization: Bearer ${APIFY_TOKEN}" \
  -H "Content-Type: application/json" \
  -d @- <<JSON > results.json
{
  "urls": ["https://example.com", "https://web.dev"],
  "strategy": "mobile",
  "scoreDropThreshold": 10,
  "googleApiKey": "${PSI_API_KEY}"
}
JSON

# One line per URL and device; regressions only appear from the second run on.
jq -r '.[] | "\(.strategy)\t\(.url)\tstatus=\(.status)\tperf=\(.scores.performance // "-")\tregression=\(.hasRegression)\t\(.regressions | join("; "))"' results.json
