# Cold Days: the full details

This is the long version, with the method, test results, sources and limits. The short version is in [README.md](README.md).

A planner for people on oxaliplatin, a chemotherapy drug. Cold can bring on tingling or numbness, and ordinary errands do not stop for it. Cold Days puts treatment dates and the local forecast on one picture of the week, so errands can be moved to a better hour, handed to someone else, or prepared for.

**Live:** https://aarav-nagar.github.io/cold-days/

Made for the CodeTheCure Winter Hackathon (Patient Experience & Support) by Aarav Nagar.

![The week view: seven days, colour showing how cold each hour feels, errands as blocks and cold days marked in yellow](assets/plan.png)

![The same view with an errand picked up, ringing the mildest hour of each day](assets/mildest.png)

![A list of milder hours for all five errands, each with its old and new time and temperature](assets/week.png)

The screenshots show a made-up person, Rosa, with the real Chicago forecast for the days they were taken.

**This is a planning aid, not medical advice. A care team's instructions come first. No patient, clinician or caregiver has tested it.**

## What it does

- Shows the next seven days, hour by hour, as colour: bluer feels colder. Cold days after an infusion are marked in yellow.
- Lets you move an errand by mouse, touch or keyboard, and shows how the temperature changes.
- Finds the mildest start time, on the same day or across the week. Across the week it looks outside cold days first.
- Offers a milder hour for every outdoor errand at once. Each keeps its day, the before and after are listed first, and the move can be undone.
- Lists what will be cold on each errand (air, metal, food, water) and how to prepare.
- Walks through the house: fridge, freezer, drinks, sink, car, handles and front door.
- Keeps a symptom diary and prints a one-page summary, a fridge card and a seven-day plan.
- Sorts warning signs into two lists with no sign in both: call 911, or call your care team.

It opens on a labelled example, so there is nothing to type to see how it works.

## Run it

No build step and no packages for the site itself.

```sh
python -m http.server 8000 --directory docs
```

Then open http://localhost:8000.

Tests:

```sh
npm test                                   # pure logic and sources (Node 22)
pip install -r requirements-test.txt
playwright install chromium
python tests/browser_test.py               # in a real browser, with the weather service faked
python tests/browser_test.py week touch    # only the checks you name
```

## How it works

| Part | File |
| --- | --- |
| Dates, treatment days, daylight saving, mildest-hour search | `docs/js/core.js` |
| The two network calls | `docs/js/weather.js` |
| Week picture and dragging | `docs/js/chart.js` |
| Medical sentences, each with the quoted words and source | `docs/js/sources.js` |
| Errand, house and warning-sign text | `docs/js/content.js` |

- The forecast is Open-Meteo's hourly "apparent temperature" (feels like).
- The search tries every allowed start time. A start is allowed if the whole errand fits inside one day and the hours you chose, and has not passed. The mildest is the one whose coldest hour is warmest; ties go to the higher average, then the earlier time. A test compares it with a brute-force search.
- "Find milder hours for all" places errands one at a time, coldest first, so no two share an hour. That is a simple order, not a search of every combination. It skips errands someone else will do, and any move that gains less than 1 °C.
- The colour field is smoothed between neighbouring hours and days so it reads like weather. The blending is only drawing; every number comes from a single forecast hour.
- "Day 0" is infusion day. With a window of 5, days 0 to 5 are marked. Later infusions are projected from the cycle length and labelled "expected".
- If the forecast cannot be loaded, a sample winter week is shown and clearly labelled as sample data.

## Medical sources

Pages were read on **2026-12-22**. The exact words relied on are in [`docs/js/sources.js`](docs/js/sources.js).

| Source | Page date |
| --- | --- |
| [DailyMed: oxaliplatin injection label and patient leaflet (Meitheal)](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=11377169-7986-45b1-8298-6f0533efa3c3) | Revised May 2024 |
| [MedlinePlus: Oxaliplatin Injection](https://medlineplus.gov/druginfo/meds/a607035.html) | Last reviewed September 1, 2010 |
| [OncoLink (Penn Medicine): Oxaliplatin](https://www.oncolink.org/cancer-treatment/oncolink-rx/oxaliplatin-eloxatin-R) | Last reviewed December 12, 2025 |
| [OncoLink: Peripheral Neuropathy](https://www.oncolink.org/support/side-effects/neurological-side-effects/peripheral-neuropathy-nerve-damage/peripheral-neuropathy-nerve-damage) | Last reviewed February 13, 2026 |
| [American Cancer Society: Peripheral Neuropathy](https://www.cancer.org/cancer/side-effects/pain/peripheral-neuropathy.html) | Last revised November 24, 2026 |
| [American Cancer Society: Chemotherapy Side Effects](https://www.cancer.org/cancer/treatment-types/chemotherapy/chemotherapy-side-effects.html) | Last revised December 14, 2026 |
| [National Cancer Institute: Nerve Problems](https://www.cancer.gov/about-cancer/treatment/side-effects/nerve-problems) | Reviewed January 15, 2020 |

Where they differ:

- **How long to avoid cold.** MedlinePlus says five days, on a page last reviewed in 2010. OncoLink says several days. The app starts at five, says where that number comes from, and lets you set the number your care team gave you.
- **How urgent a sign is.** The sources do not always give the same action for the same sign. The app puts such a sign in the stricter list. For example, throat swelling is listed under 911.

## Limits

- Not medical advice, not a diagnosis, and not tested with patients, clinicians or caregivers.
- There is no safe temperature, risk score or prediction of symptoms. A "mildest" hour can still be very cold.
- A forecast can be wrong, and it describes outdoor air, not a particular car, porch or shop.
- Covers oxaliplatin only. Label wording comes from one maker's label.
- Seven days of forecast. English only.
- Touch dragging was tested in a simulated phone browser, not on a physical phone. It has not been tried with a real screen reader user.

## Privacy

- No account, analytics or server of its own.
- Dates, errands, diary and phone number stay in this browser's local storage.
- The forecast request sends the place's coordinates, rounded to two decimals. A city search sends the words typed in the search box. Both go to Open-Meteo, which sees your internet address as any website does.
- The page is served by GitHub Pages, which logs visits like any web host.

## How AI was used

Claude Code wrote the code, tests, text and video at Aarav Nagar's request. The demo video's narration is a computer-generated voice.

## Explain it yourself

**What problem is this solving?**
After a dose of oxaliplatin, cold can bring on tingling or numbness, but errands still happen. This helps plan them around both the treatment dates and the weather.

**Why not just check a weather app?**
A weather app does not know your infusion dates or what you have to do. Here both are on one picture, with the things on each errand that will be cold.

**Where does the temperature come from?**
The free Open-Meteo forecast, using the "feels like" value for each hour.

**What does "mildest hour" mean exactly?**
Of all start times allowed, the one whose coldest hour is the warmest. It is not a safe hour, only the least cold one found.

**How do you know the search is right?**
It checks every possible start, and a test compares it with a second, simpler method on many random forecasts.

**Why does the app not say what temperature is safe?**
None of the sources give one, so making one up would be wrong.

**Why can the number of cold days be changed?**
Sources differ, and the MedlinePlus page with the number five is old. The care team knows the person.

**What happens to what I type?**
It stays in your browser. Only coordinates, and city search words, go to the weather service.

**What if the internet is down or the forecast fails?**
If the page is already loaded, it shows a sample week and says clearly that it is not real weather.

**What was the hardest part?**
Getting dates right across time zones and daylight saving, and giving one clear answer for each warning sign when sources do not quite match.

**What would come next?**
Testing with people who have had this side effect and with oncology nurses. That has not happened yet.

## Licence

Code: MIT, see [LICENSE](LICENSE). Font: Atkinson Hyperlegible Next, SIL Open Font License, with one glyph changed (see [docs/fonts/CHANGES.txt](docs/fonts/CHANGES.txt)). Weather data: [Open-Meteo.com](https://open-meteo.com/), CC BY 4.0. Place names: [GeoNames](https://www.geonames.org/).
