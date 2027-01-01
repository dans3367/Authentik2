# Jev first-name benchmark for Authentik

**Recommendation.** Keep gender-specific newsletters tied to an explicit preference. When a preference is missing, send the general version. A first name alone cannot verify a subscriber’s gender or tell us which design they would like.

On December 31, 2026, Jev `jev-1.14.0` matched the more common recorded sex for **46 of 50 names (92%)**. All four misses were among the ten names with the most mixed usage. This was a benchmark of historical U.S. first-name patterns. No subscribers were evaluated, no contact records changed and no emails were sent.

## Where it worked

| Share of records in the larger category | Names | Majority matches | Agreement | Mean share matching the prediction |
| --- | ---: | ---: | ---: | ---: |
| At least 95% | 30 | 30 | 100% | 99.56% |
| 70% to under 95% | 10 | 10 | 100% | 84.01% |
| Over 50% to under 70% | 10 | 6 | 60% | 51.95% |
| **All** | **50** | **46** | **92%** | **86.93%** |

Jev matched 22 of 25 male-majority names (88%) and 24 of 25 female-majority names (96%). The difference is two names in a deliberately balanced sample.

**Why 92% overstates what a newsletter sender could infer.** For each name, divide the number of historical records matching Jev’s prediction by all published records for that name, then average the 50 fractions equally. That gives 86.93%. Even always choosing the actual majority would yield 88.29% under the same weighting. These numbers describe the historical sample only. They cannot establish subscriber-level accuracy.

## Four majority misses

| Name | Larger recorded category | Jev choice | Jev confidence |
| --- | --- | --- | ---: |
| Angel | Male 64.8% | Female | 0.96 |
| Jessie | Male 55.1% | Female | 0.80 |
| Kendall | Female 58.9% | Male | 0.00 |
| Riley | Male 55.4% | Female | 0.26 |

Jev’s confidence is a score for the answer. The Angel result illustrates why it should not be interpreted as the probability of a person’s gender.

## Letting Jev abstain

Each request also asked Jev to return “uncertain” unless one category accounted for at least 95% of registrations. The correct response under this rule was a category for 30 names and “uncertain” for 20. Jev classified all 30 strongly associated names correctly, abstained on 13 mixed names and gave a category to seven more. **It followed the full rule on 43/50 (86%).** Those seven were Alexis, Angel, Christian, Jackie, Jessie, Jody and Shawn.

| Rule | Classified | Left generic | Matches among classified | Wrong majority |
| --- | ---: | ---: | ---: | ---: |
| Best estimate | 50 | 0 | 46/50 | 4 |
| Best estimate with score ≥ 0.95 | 33 | 17 | 32/33 | 1 |
| Cautious question | 37 | 13 | 35/37 | 2 |
| Cautious with score ≥ 0.80 | 30 | 20 | 30/30 | 0 |
| Cautious with score ≥ 0.95 | 26 | 24 | 26/26 | 0 |

These are exploratory cutoffs on the same 50 names. The 30/30 result covers only 60% of this sample. A new set of names, other languages and different birth cohorts could change it. To evaluate actual newsletter preferences, compare against a separate voluntary sample of subscribers’ chosen versions and include a neutral option.

## Method and reproduction

The [SSA national files](https://www.ssa.gov/oact/babynames/limits.html) tabulate the recorded sex on U.S. Social Security card applications. The [SSA methodology](https://www.ssa.gov/oact/babynames/background.html) explains spelling normalization, omissions of small counts and possible recording errors. The fixture uses a [pinned mirror of the historical files](https://github.com/hackerb9/ssa-baby-names/tree/0b1a1316457d55447d1a1f7bfe57ee15e53cc2f0/raw-data).

Sum published M and F counts by exact spelling across birth years 1960–2007 inclusive. Exclude ties. For each majority category, take the 15 most frequent names in the highest band and the five most frequent names in each other band, ranking by combined count and breaking ties alphabetically. The sample intentionally includes mixed-use names and is not a random sample of customers.

The [fixture](../tests/fixtures/jev-us-names.csv) was fixed before calling Jev. Each of the 50 independent requests contained a single first name and two choice questions. Counts, majority labels, and group membership stayed local. All 50 responses passed validation. The [CSV](jev-name-results.csv) contains counts, choices, scores, requested model and run timestamp.

From the Authentik project root, `node scripts/benchmark-jev-names.mjs` reviews the saved run offline. Adding `--run` makes 50 fresh requests and replaces the CSV after every response passes validation. The live mode reads only `JEV_API_KEY` and `JEV_MODEL` from the ignored local `.env`. This write-up describes the initial run.
