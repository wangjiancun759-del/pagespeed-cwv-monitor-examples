// Run the PageSpeed Insights & Core Web Vitals Monitor with apify-client and print regressions.
//
//   npm install apify-client
//   export APIFY_TOKEN=...   # https://console.apify.com/settings/integrations
//   export PSI_API_KEY=...   # free: https://developers.google.com/speed/docs/insights/v5/get-started
//   node javascript_example.mjs
//
// Exits with code 1 if any URL regressed, so it can gate a CI job.
import { ApifyClient } from 'apify-client';

const { APIFY_TOKEN, PSI_API_KEY } = process.env;
if (!APIFY_TOKEN || !PSI_API_KEY) {
    console.error('Set APIFY_TOKEN and PSI_API_KEY');
    process.exit(2);
}

const client = new ApifyClient({ token: APIFY_TOKEN });

const input = {
    urls: ['https://example.com', 'https://web.dev'],
    sitemapUrls: [], // e.g. ['https://example.com/sitemap.xml']
    maxUrls: 100,
    strategy: 'both', // 'mobile', 'desktop' or 'both'
    scoreDropThreshold: 10,
    googleApiKey: PSI_API_KEY,
};

// .call() waits for the run to finish, with no 300 s limit.
const run = await client.actor('duongtuanvu1111/pagespeed-cwv-monitor').call(input);
if (run.status !== 'SUCCEEDED') {
    console.error(`Run did not succeed: ${run.status}`);
    process.exit(2);
}

const { items } = await client.dataset(run.defaultDatasetId).listItems();
for (const row of items) {
    console.log(`${row.strategy.padEnd(7)} ${row.url}  status=${row.status}  performance=${row.scores?.performance ?? '-'}`);
    if (row.status === 'error') console.log(`        error: ${row.error}`);
    for (const r of row.regressions ?? []) console.log(`        REGRESSION: ${r}`);
}

const summary = await client.keyValueStore(run.defaultKeyValueStoreId).getRecord('OUTPUT');
if (summary) {
    const { checksPlanned, ok, error, withRegressions } = summary.value;
    console.log('Summary:', { checksPlanned, ok, error, withRegressions });
}

process.exit(items.some((row) => row.hasRegression) ? 1 : 0);
