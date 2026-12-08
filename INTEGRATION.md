# Integration guide

How to send the results of [PageSpeed Insights & Core Web Vitals Monitor](https://apify.com/duongtuanvu1111/pagespeed-cwv-monitor) to Slack, Google Sheets and CI. Every recipe uses the same idea: run the actor on a schedule, then act only on rows where `hasRegression` is `true`.

## Before you start: save a task

A task is a saved input in Apify. Using one is the recommended setup for three reasons.

1. Your PageSpeed Insights key stays in Apify (stored encrypted) instead of being pasted into n8n, Make or a CI file.
2. Each task keeps its own history, so two sites in two tasks never compare against each other. Runs started directly on the actor, without a task, share one history.
3. You can schedule a task in Apify and attach integrations (webhooks, Slack, Zapier) to it.

Steps:

1. Open https://apify.com/duongtuanvu1111/pagespeed-cwv-monitor and click **Try for free**.
2. Fill **URLs** (or **Sitemap URLs**), pick **Device strategy**, keep **Score drop alert** at 10, and paste your key into **Google API key**. Get the key at https://developers.google.com/speed/docs/insights/v5/get-started (**Get a Key**, no credit card).
3. Click **Save as a new task** and give it a name, for example `cwv-mysite`.
4. Note the task ID from the task's API panel. The endpoints below use either the actor or the task:
   - Actor: `https://api.apify.com/v2/acts/duongtuanvu1111~pagespeed-cwv-monitor/run-sync-get-dataset-items`
   - Task: `https://api.apify.com/v2/actor-tasks/YOUR_TASK_ID/run-sync-get-dataset-items` (POST with an empty body `{}` to use the saved input)
5. Get your Apify API token at https://console.apify.com/settings/integrations. Send it as the header `Authorization: Bearer YOUR_APIFY_TOKEN`.

The sync endpoint (`run-sync-get-dataset-items`) waits at most 300 seconds and returns the dataset rows as a JSON array. Google needs 10-30 seconds per check, so at the default 4 parallel checks that is about 40 checks per call. For more URLs, use the webhook recipe (section 3), which has no time limit.

## 1. n8n: Slack alert on regression

A ready-made workflow is in [`n8n/workflow.json`](n8n/workflow.json).

1. In n8n, open **Workflows**, then **Import from File**, and pick `workflow.json`.
2. Open the **Run PageSpeed monitor** node. Under **Credential**, create a new **Header Auth** credential with name `Authorization` and value `Bearer YOUR_APIFY_TOKEN`.
3. In the same node, either replace `REPLACE_WITH_YOUR_PSI_API_KEY` in the JSON body with your key, or (better) change the URL to your task endpoint and set the body to `{}`.
4. Change the URLs in the body to your pages.
5. Open **Post to Slack**, connect your Slack credential and pick the channel.
6. Click **Execute workflow** once to test, then switch the workflow to **Active**.

What the nodes do:

- **Every day at 06:00** (Schedule Trigger) starts the flow.
- **Run PageSpeed monitor** (HTTP Request) calls the actor and gets the rows. n8n turns the array into one item per row.
- **hasRegression?** (IF) passes only rows where `{{ $json.hasRegression }}` is true.
- **Post to Slack** posts the URL, device, performance score, its change and the `regressions` list.

To also hear about pages that fail to load, add a second condition to the IF node with **OR**: `{{ $json.status }}` equals `error`.

The first run has no history, so it never alerts. Alerts start from the second run.

## 2. Make: HTTP module

1. Create a new scenario. Add a **Schedule** (clock icon at the bottom) and set it to once a day.
2. Add the module **HTTP > Make a request** and fill it:
   - **URL**: the actor or task endpoint from "Before you start".
   - **Method**: `POST`.
   - **Headers**: name `Authorization`, value `Bearer YOUR_APIFY_TOKEN`.
   - **Body type**: `Raw`. **Content type**: `JSON (application/json)`.
   - **Request content**: `{}` for a task, or the full input for the actor, for example `{"urls": ["https://example.com"], "strategy": "mobile", "googleApiKey": "YOUR_PSI_API_KEY"}`.
   - **Parse response**: `Yes`.
   - **Timeout**: `300`.
3. Add **Flow Control > Iterator** and map its **Array** to the HTTP module's `Data`.
4. Click the link between the Iterator and the next module, choose **Set up a filter**, and set condition `hasRegression` with the operator **Boolean operators: Equal to** and value `true`.
5. Add **Slack > Create a Message**. Map `url`, `strategy` and `regressions` into the text. For the list, use `join(regressions; newline)`.
6. Run once to test, then turn the scenario on.

## 3. Zapier, or any webhook receiver, via Apify integrations

This recipe lets Apify run the schedule, so it has no 300-second limit.

1. In Apify Console, open your task and go to **Schedules** (left menu). Click **Create new**, set a cron such as `0 6 * * *` (daily 06:00) or `0 6 * * 1` (Mondays), and add the task.
2. Open the task's **Integrations** tab.
3. **Zapier**: in Zapier, use the Apify app with the trigger for a finished task run, then the action that fetches dataset items for that run. Add a **Filter by Zapier** step on `hasRegression` is true, then a Slack or Gmail action.
4. **Plain webhook** (n8n Webhook node, Pipedream, your own endpoint): in **Integrations**, add an **HTTP webhook**, event type **Run succeeded**, and your URL. The default payload contains `resource.defaultDatasetId`. Your receiver then fetches the rows:

   ```
   GET https://api.apify.com/v2/datasets/{defaultDatasetId}/items?clean=true
   Authorization: Bearer YOUR_APIFY_TOKEN
   ```

   and keeps the rows where `hasRegression` is true.
5. Apify's own **Slack** integration on the same tab can post a message when a run finishes. It does not filter on `hasRegression`, so use it for "run done" notices and one of the options above for regression alerts.

The run also writes a summary to the key-value store record `OUTPUT` (`ok`, `error`, `withRegressions`, and `regressed`, the list of URLs with their regressions). Fetch it with `GET https://api.apify.com/v2/key-value-stores/{defaultKeyValueStoreId}/records/OUTPUT` if one message per run is enough.

## 4. Google Sheets: log every run

Use this for a performance trend per page rather than alerts.

1. Create a sheet with the header row: `fetchedAt`, `url`, `strategy`, `status`, `performance`, `lcpMs`, `cls`, `fieldInpMs`, `fieldOverall`, `hasRegression`, `regressions`.
2. **n8n**: in the workflow from section 1, add a **Google Sheets > Append row** node after **Run PageSpeed monitor** (in parallel to the IF node). Map the columns with expressions:
   - `performance`: `{{ $json.scores?.performance }}`
   - `lcpMs`: `{{ $json.lab?.lcpMs }}`
   - `cls`: `{{ $json.lab?.cls }}`
   - `fieldInpMs`: `{{ $json.fieldUrl?.inpMs }}`
   - `fieldOverall`: `{{ $json.fieldUrl?.overallCategory }}`
   - `regressions`: `{{ $json.regressions.join('; ') }}`
   - the rest map directly (`{{ $json.url }}` and so on).
3. **Make**: after the Iterator from section 2, add **Google Sheets > Add a Row** without the filter and map the same fields.
4. Add a chart on the sheet: performance over `fetchedAt`, one series per URL.

`scores`, `lab` and `fieldUrl` are `null` on rows with `status: "error"`, and `fieldUrl` is also `null` when the page has too little Chrome traffic, so the optional chaining (`?.`) above keeps those rows from breaking the node.

## 5. GitHub Actions: check after each deploy

Run the actor after your deploy workflow and fail the job when a page regressed.

1. In your repository, add two secrets under **Settings > Secrets and variables > Actions**: `APIFY_TOKEN`, and `APIFY_TASK_ID` (the task from "Before you start", which holds your PSI key).
2. Add `.github/workflows/pagespeed.yml`:

   ```yaml
   name: PageSpeed check
   on:
     workflow_run:
       workflows: ["Deploy"]   # the name of your deploy workflow
       types: [completed]
     workflow_dispatch:

   jobs:
     pagespeed:
       if: ${{ github.event_name == 'workflow_dispatch' || github.event.workflow_run.conclusion == 'success' }}
       runs-on: ubuntu-latest
       steps:
         - name: Run pagespeed-cwv-monitor
           env:
             APIFY_TOKEN: ${{ secrets.APIFY_TOKEN }}
             APIFY_TASK_ID: ${{ secrets.APIFY_TASK_ID }}
           run: |
             curl -sS --fail-with-body -X POST \
               "https://api.apify.com/v2/actor-tasks/${APIFY_TASK_ID}/run-sync-get-dataset-items" \
               -H "Authorization: Bearer ${APIFY_TOKEN}" \
               -H "Content-Type: application/json" \
               -d '{}' > results.json
         - name: Show regressions
           run: jq -r '.[] | select(.hasRegression) | "\(.strategy) \(.url): \(.regressions | join("; "))"' results.json
         - name: Fail on regression
           run: jq -e 'any(.[]; .hasRegression) | not' results.json
   ```

3. Run it once with **Run workflow** to create the baseline. From then on it compares each deploy with the previous check.

Notes for CI:

- Keep the task to about 40 checks so the sync call finishes within 300 seconds, or use `examples/python_example.py` (it waits without a limit and exits with code 1 on regression).
- Right after a deploy, the lab signals (`scores`, `labRatings`) are what change. Real-user CrUX data covers the last 28 days, so it reacts to a release only over the following weeks.
- Lab scores move 5-10 points between identical runs. If the job fails on noise, raise **Score drop alert** in the task to 15; lab metrics crossing Google's good / needs-improvement / poor thresholds are flagged regardless.

## Cost

$4.00 per 1,000 results (one URL on one device), lower on Apify Silver and Gold plans. Example: 50 pages on mobile and desktop, checked weekly, is 400 results a month, about $1.60.
