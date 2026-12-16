# The six test cars

Every car runs on the same circuit. For a first comparison, take the Dino through a sequence of bends, then try the Testarossa. The Dino carries much less mass. The Testarossa gives you considerably more torque on the way out. For a second test, drive the F40 and the 458 Italia back to back and listen to how differently the two V8s build power.

## Standard specifications

These are the reference values used by the [garage](../src/cars.js). Follow each model link for its technical sources. CV means metric horsepower. The power column gives peak output and the engine speed at which it occurs. The simulation adds 145 kg to the listed dry weight for the driver, fuel and fluids.

| Model | Engine | Power (CV at rpm) | Dry weight | Wheelbase | Gears | Top speed |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| [1962 250 GTO](https://sportscarfacts.com/cars/ferrari/250-road-sports) | 3.0 L V12 | 300 at 7,400 | 880 kg | 2,400 mm | 5 | 280 km/h |
| [1969 Dino 246 GT](https://sportscarfacts.com/cars/ferrari/dino-206-246) | 2.4 L V6 | 195 at 7,600 | 1,080 kg | 2,340 mm | 5 | 235 km/h |
| [1984 Testarossa](https://sbraceengineering.co.uk/ferrari-specialists/ferrari-models-1980-to-1989/ferrari-testarossa/) | 4.9 L flat-12 | 390 at 6,300 | 1,506 kg | 2,550 mm | 5 | 290 km/h |
| [1987 F40](https://sportscarfacts.com/cars/ferrari/f40) | 2.9 L twin-turbo V8 | 478 at 7,000 | 1,100 kg | 2,450 mm | 5 | 324 km/h |
| [1995 F50](https://sportscarfacts.com/cars/ferrari/288-gto-to-laferrari) | 4.7 L V12 | 520 at 8,500 | 1,230 kg | 2,580 mm | 6 | 325 km/h |
| [2009 458 Italia](https://sportscarfacts.com/cars/ferrari/360-to-296) | 4.5 L V8 | 570 at 9,000 | 1,380 kg | 2,650 mm | 7 | Over 325 km/h |

Figures can vary by market, equipment and year. The Dino uses European output and [torque data from a later 246 GT](https://macchina.de/index.php/fahrzeugdaten/1036-246-gt-serie-m-2). The 458 uses the weight with forged wheels and racing seats. [Ferrari’s prospectus](https://cdn.ferrari.com/cms/network/media/pdf/16_f-1_prospectus.pdf#page=117) confirms its 2009 introduction and 9,000 rpm powertrain. The game uses 325 km/h as its drag calibration point. A short straight may end well before a car reaches its quoted maximum.

## Where the setups come from

The garage lets you combine ideas from period road cars, competition programmes and individual conversions. These combinations are fictional. Each switch changes a few simulation parameters. The setup does not reproduce the entire donor car or its bodywork.

- **250 GTO.** [The Car’s technical table](https://static1.squarespace.com/static/55b17431e4b07de0642552ee/t/577f278a2994caa7930e609d/1467950997436/1985-00_The_Car.pdf#page=3) lists both 3.55 and 4.00 final drives. Selecting 4.00 raises engine speed by about 13% at the same road speed in a given gear. Competition tyres add estimated dry grip.
- **Dino 246 GT.** [DK Engineering’s restoration of a 1973 Dino](https://www.dkeng.co.uk/restorations/89/Previously_Restored_Cars/246_dino_gt.html) documents wide Campagnolo wheels and flared arches. The game applies a grip increase to the earlier Dino. The close gearing option increases the final drive ratio by 8%. The spacing between gears stays the same.
- **Testarossa.** [Koenig Specials](https://www.koenig-specials.com/ferrari/ferrari-testarossa84-92.html) lists a twin-turbo conversion and sports suspension. The game uses 700 CV and retains the standard 6,300 rpm power peak. That combination requires about 780 Nm at peak power. The simulated curve peaks at 810 Nm, above Koenig’s quoted 690 Nm. The 338 km/h target and suspension grip change are estimates.
- **F40.** [Michelotto’s CSAI-GT conversion](https://www.dkeng.co.uk/restorations/91/Previously_Restored_Cars/ferrari_f40.html) combined lighter panels, LM brakes and engine work. The game separates them. The 1,050 kg setting represents the complete competition car’s reported weight. DK reports approximately 590 bhp. The game uses 590 CV as a tuning target, with estimated torque, speed and braking gains.
- **F50.** The [F50 GT project](https://www.classicdriver.com/en/article/cars/1996-ferrari-f50-gt-one-three) inspired the suspension option. The [1999 Koenig F50 road test](https://hcmc-archive-magazines.pages.dev/1999-09%20September%20Magazine.pdf#page=9) documents AP Racing brakes on a separate twin-turbo conversion. The game keeps the naturally aspirated engine and adjusts grip and braking independently.
- **458 Italia.** The [458 Challenge](https://www.topgear.com/car-news/supercars/ferrari-458-challenge-news-458-challenge-red-light-2010) paired shorter gearing with racing slicks. Here the options increase overall reduction by 7.5% and raise dry grip. Both effects are estimates.

The [driving model and test results](physics.md) explain the reconstructed torque curves, gearing, assists and simulated braking distances. Use lap times to compare setups within the game.
