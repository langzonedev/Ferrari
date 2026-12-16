# Cockpit instruments

The [instrument faces](../src/instruments.js) are drawn in code. Each layout takes cues from a period reference. The panel dimensions, scales, colours, lettering and needle travel are approximations for a shared cockpit camera. Different chassis, markets and production years can have different instruments.

| Model | Layout and reference |
| --- | --- |
| 250 GTO | A grey central rev counter, thin light needles and four auxiliary dials. [Motor Sport’s description of Innes Ireland’s car](https://www.motorsportmagazine.com/archive/article/october-2010/40/italian-blood-british-heart/) confirms it had no speedometer. The game adds a small speed readout beneath the rev counter. |
| Dino 246 GT | A clock, speedometer, four small dials, tachometer and electrical gauge on an alloy panel. The arrangement follows [Kurubee’s photographed 246 GTS cockpit](https://kurubee.jp/hobby/8386.html), a related open-top model. |
| Testarossa | Amber lettering, a 320 km/h scale on the left, oil pressure above coolant temperature and a rev counter on the right. See the [1991 example photographed by Schaltkulisse](https://schaltkulisse.com/wp-content/uploads/2025/07/Ferrari-Testarossa-1991-nero-expose.pdf#page=7). |
| F40 | Two large instruments flanked by coolant and turbo pressure dials. The [F40 technical manual, controls and instruments](https://manualzz.com/doc/55811640/ferrari-1992-f40--f40-technical-manual?lang=en) lists the gauges. The additional console instruments are omitted. |
| F50 | A rev counter to the left of the speedometer, with smaller gauges grouped to the driver's left. See the [1995 owner’s manual, section 2.4](https://www.iw1axr.eu/manuali_uso/1995%20FERRARI%20F50%203ed%20Uso%20Manutenzione%20pages%20181.pdf#page=22). |
| 458 Italia | A large yellow rev counter and gear display framed by two screen areas. The right screen shows road speed. See the [458 Italia owner’s manual, pages 36 and 92](https://www.rossocorsa.com/wp-content/uploads/2023/03/458italia.pdf#page=36). |

Speed, engine rpm, selected gear, shift prompt and F40 boost respond to the simulated car. The extra numeric windows and shift lamp help drivers read the panel at smaller screen sizes. The auxiliary oil pressure display follows rpm for visual effect. Temperature, fuel, clock and electrical displays are decorative.

Each dashboard paints a static face once and reuses it behind the moving elements. The cockpit uploads a new texture when the displayed values change.
