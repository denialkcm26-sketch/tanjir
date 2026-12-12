# Tanjir: meal planner and grocery budget for Bosnian supermarkets

One app, three ways to use it: the **web app** (also installable on iPhone), the **Mac app** (`.dmg`), and the **price scraper** that keeps store prices current.

```
tanjir/
  web/        the app (index.html), photos, store catalog, iPhone web-app files
  desktop/    Mac app project (Electron) that builds Tanjir.dmg
  scraper/    price scraper (Node, no extra packages)
  .github/    optional daily job: scrape prices and publish the web app
```

## 1. Mac app (.dmg)

You need Node.js 20 or newer once: download the macOS installer from https://nodejs.org and run it.

Then, in Terminal:

```bash
cd ~/Downloads/tanjir/desktop      # wherever you unzipped it
npm install                        # downloads Electron, about 2 minutes
npm run dist                       # builds dist/Tanjir-1.0.0-arm64.dmg
```

Open the `.dmg` in `desktop/dist/` and drag **Tanjir** into Applications.

The app isn't signed with an Apple developer certificate, so the first time you open it, **right-click Tanjir → Open → Open**. If macOS still refuses, go to System Settings → Privacy & Security and click **Open Anyway**. After that it opens normally.

To try it without building: `npm start`.

In the Mac app, **Prices → Update prices now** runs the scraper directly. Desktop apps aren't blocked from reading other websites the way browsers are.

## 2. iPhone

An iPhone web app needs to be hosted at a web address. Pick one of these:

**A. GitHub Pages (free; prices also update automatically every morning)**
1. Create a free account at github.com and a new repository, e.g. `tanjir`.
2. Upload the whole `tanjir` folder (Add file → Upload files; drag everything in, including the `.github` folder).
3. In the repository: Settings → Pages → Source: **GitHub Actions**.
4. Open the Actions tab and run **Update prices and publish** once. Your address will be `https://YOUR-NAME.github.io/tanjir/`.

**B. Netlify Drop (fastest, no account needed at first)**
1. Go to https://app.netlify.com/drop and drag the `web` folder onto the page.
2. You get an address like `https://something.netlify.app`.

**Then, on the iPhone:** open the address in **Safari** → tap **Share** → **Add to Home Screen** → **Add**. Tanjir opens full screen like a normal app and keeps working offline. Your plan, pantry and prices are stored on the phone.

## 2b. iPad

Same steps as iPhone. Open your Tanjir address in **Safari** on the iPad → tap **Share** (the square with the arrow, top right) → **Add to Home Screen** → **Add**.

- **Portrait** (iPad mini, iPad, iPad Air, iPad Pro 11"): full-width layout, two columns (list and totals side by side), 3-column recipe grid, floating tab bar with labels.
- **Landscape** and **iPad Pro 13"**: sidebar layout like the Mac app.
- The layout follows the iPad as you turn it. Each device keeps its own plan, pantry and prices.

To see every layout without a device: in the app, Profile → *Mac, iPad & iPhone preview*.

## 3. Price scraper

```bash
node scraper/scrape.mjs                  # writes web/prices.json
node scraper/scrape.mjs --only korpa     # just korpa.ba
```

Load the result in the app: **Prices → Load prices file → prices.json**. A hosted copy (GitHub Pages, Netlify) picks up `web/prices.json` automatically.

| Source | Status |
|---|---|
| **korpa.ba** shop menus (schema.org data with name and price in KM) | Works. Tested on Amko Komerc Pionirska, 11 Dec 2026: 56 of the app's products matched. On 11 Dec 2026 Korpa listed Amko shops in Sarajevo, Vogošća and Mostar; other chains are picked up automatically if Korpa adds them. |
| **Bingo web shop** (bingoshop.ba search) | Experimental; it reads schema.org product data if the page has it. |
| Konzum, Mercator, Robot, Penny web shops | Off by default in `scraper/sources.json`. Their search addresses couldn't be confirmed (some sites didn't answer). Open the shop, search for something, copy the address with `{q}` in place of the search word, and set `"enabled": true`. |
| **usporedicijene.ba** (official FBiH price comparison, Federalno ministarstvo trgovine) | Its data needs access granted by the ministry. If you get API access, it can be added as a source. |
| Statistics agency (BHAS) monthly average prices, FBiH price caps | Used for the app's estimates where no store price is known. |

The scraper reads each site's robots.txt, identifies itself, and waits 1.5 s between requests. Prices from Korpa are delivery-platform prices and can differ slightly from the shelf price.

Matching rules (which store item counts as "mlijeko 2,8%", "pileći file" and so on) are at the top of `scraper/scrape.mjs`. `scraper/test/` contains a saved Korpa page to test changes offline:

```bash
node scraper/scrape.mjs --fixture scraper/test/korpa-amko-fixture.html --out /tmp/test.json
```

## Notes

- **Account and sync:** opened in Claude (claude.ai, or the Claude app on iPhone/iPad), Tanjir signs you in with your Claude account and syncs your plan, pantry, budget and appearance between devices; only you can read them. The installed Mac app and home-screen web app use a local profile; move data between devices with Profile → *Copy backup* / *Restore from backup*.
- **Appearance (Profile → Appearance):** dark, light or match-device theme; 6 accent colours; colourful or calm cards; normal, large or extra-large text; which screen the app opens on; greeting by name.
- **Month view (sidebar → Month):** calendar of every planned meal for the whole period, with costs per day, week and month. Tap a day to open it on Home. *Plan a whole month* sets the dates to the next 30 days.
- **Monthly budget (Profile → Monthly budget):** enter your grocery budget per month; each week gets month × 12 ÷ 52.
- **Mixed plan (Profile → Diet plan → Mixed · by person):** Protekal-style meals for the people you set, everyday meals for the rest of the household, one combined shopping list and budget.
- **Notifications (bell on Home):** price drops of 5% or more on your cart, your store or items you watch; prices that hit the target you set (Prices → bell next to a product); new lowest prices; cart items at least 15% cheaper at another store; pantry food to use soon. Promotions (akcije) show up as price drops between two price updates. The Mac app also shows Mac notifications after "Update prices now". On iPhone they appear inside the app; alerts while the app is closed would need a push server.
- **Stores:** Bingo, Konzum, Mercator, Amko, Crvena jabuka, Robot, Penny, Hoše, Tropic, Kort, Mega Diskont, Đurić. Đurić and Tropic have no web shop the scraper can read yet; the scraper adds them automatically if they appear on Korpa.

- **Protekal-style plan:** built from your Protekal sheets (phases 1–3, Group A/B vegetables, protein portions). Protekal meals are fortified; real food is not the same, so check the swaps and portion sizes with the doctor who supervises your plan, and keep taking the supplements they prescribed.
- **Photos:** Wikimedia Commons, under their free licences, resized. Credits are in the app under Profile → Photo credits.
- **Your data** (plan, pantry, prices) stays on each device; nothing is uploaded.


## Accounts for you and your partner

The first time anyone opens the Mac app (or the home-screen web app on iPhone/iPad) they see **Sign in / Create account**. Each person gets their own plans, pantry, budget and appearance. Several people can use the same Mac: the sign-in screen lists the accounts on that device, and **Profile → Sign out** switches between them.

Accounts work in two ways:

- **With an account server (recommended, free):** you sign in with your email on any device and everything syncs. Forgotten passwords can be reset by email.
- **Without one:** accounts are kept on that one device only. Use *Copy backup* / *Restore from backup* in Profile to move data.

### Set up the account server (about 5 minutes, once)

1. Create a free project at https://supabase.com (sign in with GitHub or email). Pick the region *Central EU (Frankfurt)*.
2. In the project, open **SQL Editor → New query**, paste the contents of `supabase/setup.sql`, press **Run**.
3. Optional: **Authentication → Sign In / Providers → Email**, turn off *Confirm email* if you don't want people to confirm their email before the first sign-in.
4. Open **Project Settings → API** (or **Data API**) and copy the **Project URL** and the **anon public** key into `web/config.js`.
5. Build the Mac app again (`cd desktop && npm run dist`) and send the new `.dmg` to your partner. Everyone who installs it can create an account straight away.

Already sent the app before setting up the server? In Profile of a connected device tap **Copy connection code** and send it; on the other device tap **Connect account server** on the sign-in screen and paste it.

The anon key is meant to be public: it only lets people create accounts and reach their own row, because of the row-level security in `setup.sql`.

In Claude (the shared preview link), you're signed in with your Claude account instead, and no server is needed.
