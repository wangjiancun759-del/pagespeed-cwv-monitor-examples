"""Run the PageSpeed Insights & Core Web Vitals Monitor with apify-client and print regressions.

    pip install "apify-client>=3"
    export APIFY_TOKEN=...   # https://console.apify.com/settings/integrations
    export PSI_API_KEY=...   # free: https://developers.google.com/speed/docs/insights/v5/get-started
    python python_example.py

Exits with code 1 if any URL regressed, so it can gate a CI job.
"""

import os
import sys

from apify_client import ApifyClient

client = ApifyClient(os.environ['APIFY_TOKEN'])

run_input = {
    'urls': ['https://example.com', 'https://web.dev'],
    'sitemapUrls': [],  # e.g. ['https://example.com/sitemap.xml']
    'maxUrls': 100,
    'strategy': 'both',  # 'mobile', 'desktop' or 'both'
    'scoreDropThreshold': 10,
    'googleApiKey': os.environ['PSI_API_KEY'],
}

# .call() waits for the run to finish, with no 300 s limit.
run = client.actor('duongtuanvu1111/pagespeed-cwv-monitor').call(run_input=run_input)
if run is None or run.status != 'SUCCEEDED':
    sys.exit(f'Run did not succeed: {run and run.status}')

regressed = 0
for row in client.dataset(run.default_dataset_id).iterate_items():
    perf = (row.get('scores') or {}).get('performance')
    print(f"{row['strategy']:7} {row['url']}  status={row['status']}  performance={perf}")
    if row['status'] == 'error':
        print(f"        error: {row['error']}")
    for r in row.get('regressions') or []:
        print(f'        REGRESSION: {r}')
    regressed += bool(row.get('hasRegression'))

summary = client.key_value_store(run.default_key_value_store_id).get_record('OUTPUT')
if summary:
    print('Summary:', {k: summary['value'].get(k) for k in ('checksPlanned', 'ok', 'error', 'withRegressions')})

sys.exit(1 if regressed else 0)
