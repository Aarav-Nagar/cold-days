# Cold Days

**One chemo drug can make cold bring on tingling or numbness. Cold Days helps plan errands for the mildest hours.**

[**Open the site**](https://aarav-nagar.github.io/cold-days/) · [Watch the demo](https://youtu.be/IDrCEggpZOQ) · [Full details and medical sources](DETAILS.md)

![A week of weather in color, with errands as blocks and cold days marked in yellow](assets/plan.png)

> This is a planning aid, not medical advice. Your care team's instructions come first. No patient, clinician or caregiver has tested it.

## What it does

Oxaliplatin is a chemotherapy drug. For days after a dose, cold can bring on tingling or numbness. A weather app does not know your treatment dates, and a calendar does not know the weather. Cold Days puts both on one picture.

- **See the week.** Bluer means it feels colder. The days after a treatment are marked in yellow.
- **Move an errand** and see how the temperature changes, or let it find the mildest hour.
- **Get ready.** It lists what will be cold on each trip, such as air, metal, food or water, and how to prepare.
- **Know who to call.** Warning signs are sorted into "call 911" and "call your care team".
- **Print it:** a one-page summary, a fridge card and a seven-day plan.

It opens on an example with a made-up person, so you can try it without typing anything.

![Milder hours suggested for five errands](assets/week.png)

## How it works

1. You enter your treatment dates and a city.
2. It gets the hourly "feels like" forecast from Open-Meteo.
3. It checks every start time you allow and picks the one whose coldest hour is the warmest.

Every medical sentence is tied to a source, with the exact words saved in [`sources.js`](docs/js/sources.js).

## Your privacy

There are no accounts and no tracking. Your dates, errands and diary stay in your browser. Only the rough location and any city you search for go to the weather service.

## Run it on your computer

```sh
python -m http.server 8000 --directory docs    # open http://localhost:8000
npm test                                        # Node 22
```

## Good to know

- No source gives a safe temperature, so the app never claims one. The mildest hour can still be very cold.
- It covers one drug, oxaliplatin, and seven days of forecast.
- Sources differ on how many days to avoid cold. It starts at five, from a MedlinePlus page last reviewed in 2010, and you can set the number your care team gave you.

## Credits

Made by Aarav Nagar for the CodeTheCure Winter Hackathon. Weather: [Open-Meteo](https://open-meteo.com/), CC BY 4.0. Place names: [GeoNames](https://www.geonames.org/). Font: Atkinson Hyperlegible Next, SIL OFL, with [one glyph changed](docs/fonts/CHANGES.txt).

**AI help:** Claude Code wrote the code, tests, text and video at Aarav's request. The demo voice is computer generated. Code: [MIT](LICENSE).
