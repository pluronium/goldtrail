# Goldtrail · WoW Forever

[Open Goldtrail](https://pluronium.github.io/goldtrail/) · [Deployment status](https://github.com/pluronium/goldtrail/actions)

The app can also run before Cloudflare is configured. When both Cloudflare secrets are absent, Pages reads the [Umbral Market public API](https://umbralmarket.com/forever/developers) directly. Set both Cloudflare secrets and rerun the workflow to deploy the Worker. If only one is provided, the workflow stops to flag the incomplete configuration.

A farming simulator with 50 routes across 16 zones and 35 dungeon runs across 28 dungeons. GitHub Pages serves the app and maps. A Cloudflare Worker fetches auction prices, keeps Blizzard OAuth credentials server-side, and returns prices and sale estimates. The existing ChatGPT Site is independent of this repository.

## Dungeon estimates

Open [Dungeons](https://pluronium.github.io/goldtrail/#dungeons) to compare personal gold per clear and per hour. Each selectable wing has a stable link such as [Dire Maul East](https://pluronium.github.io/goldtrail/#dungeons/dire-maul-east). The log averages actual net gold by wing and auction house on the device. Plans and favorites are saved separately from open-world settings.

The [Forever Wiki directory](https://www.foreverwiki.net/dungeons/) and [MaxDPS](https://maxdps.com/forever/dungeons) supply the dungeon roster. The app links each dungeon to its MaxDPS map and published loot tables. Dungeon map and header art come from MaxDPS. Vendor values for gear use [Wowhead Forever](https://www.wowhead.com/forever) tooltips in copper. [QuestieDB](https://github.com/Questie/QuestieDB/tree/master/data/Forever) provides reference gathering objects. World pins are schematic. The maps, encounter tables and vendor values are static data. Only tradable materials follow the hourly market refresh.

The simulator divides coin, common loot and expected vendor value of boss equipment among players. It assumes one gear drop at most per included encounter and assigns no gear income where data is missing. Each gear contribution is vendor copper times the published percentage divided by the larger of 100 and the sum of published percentages. Sample enemies inform the editable kill and copper assumptions. Clear times, quantities and yields are illustrative. Change them under Adjust and record real net results with Log run. Gathering income defaults to the gatherer and can be shared. Costs apply to the individual. Time includes resets and gathering. Hourly estimates cap runs at [five per hour](https://worldofwarcraft.blizzard.com/en-us/news/24315281/wow-forever-hotfixes-december-18-2026).

## First deployment

Use an empty GitHub repository, for example `goldtrail`. The GitHub Pages site and Worker endpoints will normally be public. Review the [GitHub Pages visibility guidance](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site) before publishing. The app stores saved routes and settings in each visitor's browser. There is no account sign-in or migration of the current site's saved settings.

1. In [Cloudflare Workers & Pages](https://dash.cloudflare.com/), create a Worker named `goldtrail-api-<GitHub repository ID>` with a workers.dev address. Use the numeric ID from `gh api repos/OWNER/REPO --jq .id`. For this repository the Worker already exists. Set the GitHub Actions repository **variable** `WORKER_ORIGIN` to the HTTPS workers.dev URL without a trailing slash. Give an [account token](https://developers.cloudflare.com/fundamentals/api/get-started/account-owned-tokens/) the Individual Workers Editor role for only this Worker. Record its expiry so you can rotate it.
2. In GitHub, [create the repository](https://github.com/new) without a README, license, or .gitignore. Choose **Settings → Secrets and variables → Actions → New repository secret** and add the values below. Use the Secrets tab. Keep these out of source files and repository variables.
3. Under **Settings → Pages → Build and deployment**, select **GitHub Actions** as the source. If GitHub requires a first commit, push first, then select the source and rerun the workflow. Use HTTPS.
4. From the repository root run the push commands below. The workflow deploys the API, checks its release and browser origin, inserts its public URL in the Pages build, then publishes only `dist/`. The API name is `goldtrail-api-<GitHub repository ID>`. The URL comes from the repository variable.
5. Open **Actions → Goldtrail checks and deployment**. The package summary links to the health endpoint. The publish job links to the live app, usually `https://OWNER.github.io/goldtrail/`. Open the auction house selector and check its data source and timestamp.

| GitHub Actions repository secret | Value |
| --- | --- |
| `CLOUDFLARE_ACCOUNT_ID` | Required for Worker deployment. Cloudflare account ID |
| `CLOUDFLARE_API_TOKEN` | Required for Worker deployment. Editor token for this Worker |
| `BLIZZARD_CLIENT_ID` | Blizzard developer OAuth client ID for direct pricing |
| `BLIZZARD_CLIENT_SECRET` | Matching Blizzard developer client secret |

For direct Blizzard pricing, set both Blizzard values. Use a fresh secret if a previous one was shared in chat. If you rotate credentials that another site uses, update that site too. The Worker uses the client credentials flow. It does not redirect players to sign in. With both Blizzard settings omitted on a fresh Worker, the public Umbral Market feed supplies prices. Providing just one setting fails deployment. The upload preserves existing Worker secrets when both are omitted. To remove direct access, remove the GitHub secrets and the matching Worker bindings in Cloudflare.

### Push the repository

If you opened the supplied local Git checkout, it already has a commit on `main`. If you downloaded the ZIP instead, extract it, open a terminal in the directory containing `package.json` and run this block once. Make sure the hidden `.github/workflows/deploy.yml` file is present.

```sh
git init -b main
git add .
git commit -m "Set up Goldtrail for Pages and Workers"
```

For either option, substitute your GitHub username and repository name below. Authenticate with GitHub when prompted.

```sh
git remote add origin https://github.com/OWNER/goldtrail.git
git push -u origin main
```

## Updates and recovery

- Push to `main` for automatic deployment. Pull requests targeting `main` only run checks. **Actions → Goldtrail checks and deployment → Run workflow** on `main` redeploys after a secret or domain change.
- Protect `main` and review workflow changes. Only the API deployment step gets the four repository secrets. Wrangler bundles the code without credentials. The workflow updates the existing Worker using the [Cloudflare upload API](https://developers.cloudflare.com/workers/configuration/multipart-upload-metadata/) with secret bindings in memory. Only the public Worker URL enters the browser build.
- If the Worker health test fails, check the subdomain, token scope and Pages URL. It checks HTTPS, CORS and the release ID. It does not verify the upstream auction service. Inspect `/api/prices?market=US-PvP-Alliance` on the Worker for the current source. A direct connection reports `source` as `Blizzard` and `connection` as `direct`. The API permits reads from the configured Pages origin. CORS does not prevent direct non-browser requests.
- API and Pages deploy in sequence. If Pages fails, the API may already be updated. Fix the failure and rerun, or revert the problem commit on `main` and push the revert to redeploy both.
- One hour of in-memory caching per Worker instance and browser reduces upstream calls. A public feed can provide sale rates or fallback prices. If both services fail, the browser retains cached data or the dated US PvP Alliance snapshot. Drop samples and map pins are bundled reference data and change only when the repository is updated.

## Local development

Use Node.js 24 with npm. Run these commands in the repository root. Windows PowerShell users can substitute `npm.cmd` for `npm`.

```sh
npm ci
npm run check
npm run dev
```

Open [the local simulator](http://127.0.0.1:8787/). The development command builds once and serves the frontend and Worker together. Restart after editing. Optionally copy `.dev.vars.example` to `.dev.vars` to use local Blizzard credentials. Never commit that file.

`npm run check` runs TypeScript checks, model and API tests, a browser build with asset checks, and a Wrangler dry run. Tests use simulated network responses. In production the workflow provides the HTTPS `API_ORIGIN` automatically. For a manual static build supply the Worker origin with no path or trailing slash, set `PAGES_BUILD=true`, and run `npm run build`. Configure the Worker’s `ALLOWED_ORIGIN` to match the URL scheme and hostname of the browser app, excluding its repository path.

## Skinning and Mining

The simulation shares one hour between movement, fighting, skinning and mining. Each mapped vein counts as one stop. Nearby alternative types share that stop's weight. The total includes ore, stones, gems and other materials from the [Farmboy Forever mining samples](https://farmboy.evyl.net/farms/ore) collected December 18, 2026 in `lib/gathers.json`. Vendor prices come from [Forever Wiki](https://www.foreverwiki.net/). Rates are mean units per recorded gather. The default of three successful taps per whole vein is an adjustable assumption, independent of the time set for a whole node. Manual unit overrides are per eligible whole vein. The Hyjal map covers Heavy Thorium only.

For calibration, select **Adjust simulation → Kill rate → Timed Skinning + Mining**. Record total kills, whole veins mined and elapsed minutes for the same session. These counts replace modeled kill and node rates only for that pairing. The forecast still uses average loot and auction sales. The crystal-free total shows the effect of missing rare crystals.

## Silithus

Three suggested circuits follow [QuestieDB Forever](https://github.com/Questie/QuestieDB/tree/master/data/Forever) spawn coordinates. Mining counts surface veins, excluding underground hive deposits. Rare Black Lotus locations are excluded. Spawn capacity and five-minute respawns are adjustable estimates.

- Stonelash Scorpids use [69 looted corpses](https://foreverdroprate.com/mobs/11735) and [2,511 skinning records](https://farmboy.evyl.net/skinning?region=us).
- [Dust Stormer](https://www.wowhead.com/forever/npc=11744/dust-stormer) rates use 1,131 records. If empty kills are missing from the sample, the estimate runs high.
- [Twilight Avengers](https://www.wowhead.com/forever/npc=11880/twilight-avenger) use 5,311 records for Runecloth and Encrypted Twilight Text. Coin and potion rates use [Classic estimates](https://www.foreverwiki.net/w/Twilight_Avenger/).

## Project layout

- `app/` contains the React UI and map explorer.
- `lib/` contains market definitions, farming calculations, routes and the offline snapshot.
- `public/` contains the maps, art, icons and fonts. Keep the bundled font licenses.
- `worker/` contains the read-only pricing and health endpoints.
- `.github/workflows/deploy.yml` defines the [Pages workflow](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages). The [Worker secrets documentation](https://developers.cloudflare.com/workers/configuration/secrets/) describes runtime credentials.

Goldtrail is an independent fan project. In the app, open **Sources & method** and **Route guide** for market, map, loot and asset credits.
