# Survival Garden

**[Try it in your browser](https://portfolio.kabelmadouae.com/survival-garden/)**

686 women joined a German breast cancer trial. Here each of them is a flower. Press play and five years pass. If the cancer returns or she dies, the flower loses its colour. If her follow-up ends first, only a small dot is left.

![The garden at month 30](images/garden.png)

The dots matter most here. Half the difficulty of survival analysis is patients whose ending you never learn, and it is hard to see that in a table.

Built with Python, DuckDB SQL, lifelines, scikit-survival and plain JavaScript.

## What is in it

- **Data pipeline** in DuckDB SQL: raw file, cleaned table, model features. Six data quality checks stop the run if something is off.
- **Kaplan-Meier curves in plain SQL**, tested against the `lifelines` library.
- **A Cox survival model**, compared with a random survival forest and with a baseline that only knows the number of affected lymph nodes.
- **A web page without a framework or build step.** The Cox model runs in the browser, and a test proves it gives the same answers as Python.

## Results

Measured on patients the model had not seen (5-fold cross-validation, repeated 5 times):

| Model | Ranks two patients correctly (C-index) | Error of its probabilities (Brier, lower is better) |
|---|---|---|
| Lymph nodes only | 0.646 | 0.176 |
| **Cox model** | **0.689** | **0.166** |
| Random survival forest | 0.692 | 0.167 |

The forest is no better in any way that matters here, so the page uses the Cox model, which is easier to explain. Its probabilities also hold up: in the group where it predicted 36% recurrence-free at three years, 37% were.

## Run it

To see the page, open `site/index.html` in a browser. To rebuild everything from the raw data (about 15 seconds):

```bash
pip install -r requirements.txt
python -m pipeline.run
python -m pytest
node --test tests/survival.test.js
```

## Change it

| I want to change | Edit |
|---|---|
| Title, text, speed, garden layout, link to the main website | `site/config.js` |
| Colours of the flowers, lines and bars | the top of `site/draw.js` |
| Colours of the page and buttons | `:root` at the top of `site/style.css` |
| The logo | `site/favicon.svg` |
| How a flower is drawn | `flower()` in `site/draw.js` |
| When a flower changes, and the order in a bed | `site/garden.js` |
| How patients are grouped in the curves | `pipeline/sql/03_gold.sql`, then `GROUPS` in `site/main.js` and the options in `site/index.html` |
| What the model uses | `FEATURES` in `pipeline/model.py`, `03_gold.sql`, and `features()` in `site/survival.js` |

After changing anything in `pipeline/`, run `python -m pipeline.run` and refresh the page.

## Limits

The trial is more than thirty years old and has 686 patients, so this is a way to learn and not a medical tool. Switching hormone therapy on or off in the page shows an association in this data, not what treatment would do for one person.

## Data

German Breast Cancer Study Group 2. M. Schumacher et al. (1994), *Journal of Clinical Oncology* 12, 2086-2093. The copy here comes from the `lifelines` Python package.

The fonts are Instrument Serif, Inter Tight and Doto, under the SIL Open Font License. The licences are in `site/fonts/`.
