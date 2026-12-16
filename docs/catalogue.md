# Ferrari archive

This fan research index spans 1947 through 2026. It covers **507 models and named variants** across 257 road cars, 165 race or track cars and 85 Grand Prix cars. Every year has at least one entry. Six cars also have driving models in the [garage](../src/cars.js).

| Field | Coverage | Meaning |
| --- | ---: | --- |
| Year | 507 | A year associated with introduction, production or the first racing season |
| Engine | 505 | Basic layout, such as V8 or flat-12 |
| Power | 290 | Metric horsepower (CV, equivalent to PS) |
| Speed | 192 | Reported top speed in km/h. A leading `>` preserves a published lower bound |
| Reference | 507 | A source on the model, its family or its place in the chronology |

## What counts as a car

The starting point is [Ferrari’s account of the 125 S in 1947](https://cdn.ferrari.com/cms/network/media/pdf/cos_ferrari_inizio_celebrazioni_70_anni_eng.pdf). The archive includes Dino, some one-offs, concepts and coachbuilt variants, and separate entries for many coupés and spiders. It excludes the earlier Auto Avio Costruzioni 815. Production runs, special liveries, individual chassis and market-specific equipment are covered selectively. The total depends on those choices and should be described as a curated collection.

The categories are browsing aids. Road includes design studies and homologation models such as the 250 GTO. Race includes sports prototypes, customer track cars and other single-seaters. F1 includes cars raced in World Championship Grands Prix, including the 500 F2 from the Formula Two rules era.

## Research and limits

The historical cross-checks used [Tutte le Rosse](https://www.tuttelerosse.com/models/), [ROSSOautomobili](https://rossoautomobili.com/pages/ferrari-list), [Made in Maranello](https://made-in-maranello.fr/en/models/comparison) and [Sports Car Facts](https://sportscarfacts.com/cars/ferrari). Ferrari’s interactive model pages required browser verification, so the index uses accessible manufacturer publications alongside secondary references. Each row links to a relevant reference. Family pages can cover several variants. Dates and figures sometimes differ among sources.

Selected primary records include the [1984 GTO specification](https://cdn.ferrari.com/cms/network/media/pdf/CS_Ferrari_GTO_Legacy_Tour_2024_gbr.pdf#page=3), [458 Italia launch and engine details](https://cdn.ferrari.com/cms/network/media/pdf/16_f-1_prospectus.pdf#page=117), [812 Competizione data sheet](https://cdn.ferrari.com/cms/network/media/pdf/CS_812_Competizione_812_Competizione_A_gbr.pdf#page=11), [FIA WEC’s 499P launch specification](https://www.fiawec.com/en/news/la-ferrari-499p/7470), [Ferrari’s 499P Modificata figures](https://cdn.ferrari.com/cms/network/media/pdf/Ferrari_499P_Modificata_it.pdf#page=5) and [296 Speciale technical information](https://cdn.ferrari.com/cms/network/media/pdf/CS_296_Speciale_gbr.pdf).

Performance figures are reported specifications for a particular version. Race outputs can change with development, qualifying trim, boost limits or balance-of-performance rules. Hybrid outputs use combined figures where available. Engine labels are short and do not consistently encode induction or energy recovery. Missing measurements are omitted. The garage maintains its own [vehicle physics](physics.md).

## Updating the archive

Edit [the tab-separated facts](../scripts/catalogue.tsv). Leave unknown fields empty. The last column identifies a reference. A plain slug opens a Tutte le Rosse model, `+` selects Made in Maranello, `$` selects Sports Car Facts, and `@` looks up an individual link in [the generator](../scripts/catalogue.mjs).

Rebuild offline with Node from the repository root.

```sh
node scripts/catalogue.mjs
node scripts/catalogue.mjs --check
```

The check validates model IDs, dates, ranges, categories, URL structure, year coverage and agreement with the stock garage figures. It compares the generated data with [the shipped catalogue](../public/catalogue.json). It does not contact external sites. The game stores the facts locally, while opening an external reference requires internet access.
