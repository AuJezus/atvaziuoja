/**
 * Copy for the job pages added 2026-12: Search Console window, locksmith and
 * appliance queries plus winter demand. One object per job keeps the three
 * languages side by side; gen-problem-pages-messages.ts merges these into the
 * same maps the older jobs use (blurbs, SEO headings, focus bullet, FAQ q3).
 *
 * Keys: `${categoryId}.${problemId}`.
 */
type Lang = "lt" | "en" | "ru";
type PerLang<T> = Record<Lang, T>;

export type JobCopy = {
  /** Unique intro paragraph. */
  blurb: PerLang<string>;
  /** Search-phrase <h1> and the lowercase noun phrase used inside FAQ text. */
  seo: PerLang<{ h1: string; job?: string }>;
  /** First "what we do" bullet. */
  focus: PerLang<string>;
  /** Third FAQ item. */
  faq3: PerLang<{ q: string; a: string }>;
};

export const jobs2026: Record<string, JobCopy> = {
  "santechnikas.maisytuvo-keitimas": {
    blurb: {
      lt: "Maišytuvą verta keisti, kai jis laša ir po kasetės keitimo, kliba korpusas, užkalkėjo snapas arba atnaujinate virtuvę ar vonią. Meistras užsuka vandenį, nuima seną maišytuvą, sumontuoja naują su naujomis lanksčiomis žarnelėmis ir patikrina, ar jungtys sausos. Užklausoje parašykite, kur maišytuvas (virtuvė, praustuvas, vonia ar dušas) ir ar naujas jau nupirktas.",
      en: "Replace a tap when it still drips after a new cartridge, the body wobbles, the spout is scaled up, or you are refreshing the kitchen or bathroom. The plumber shuts the water off, removes the old tap, fits the new one with fresh flexible hoses and checks every joint is dry. Tell us where the tap is (kitchen, basin, bath or shower) and whether you already have the new one.",
      ru: "Смеситель стоит менять, когда он капает и после замены картриджа, шатается корпус, излив зарос накипью или вы обновляете кухню или ванную. Мастер перекрывает воду, снимает старый смеситель, ставит новый с новой гибкой подводкой и проверяет, что соединения сухие. В заявке укажите, где смеситель (кухня, раковина, ванна или душ) и куплен ли уже новый.",
    },
    seo: {
      lt: { h1: "Maišytuvo keitimas", job: "maišytuvo keitimas" },
      en: { h1: "Tap and mixer replacement", job: "tap replacement" },
      ru: { h1: "Замена смесителя", job: "замена смесителя" },
    },
    focus: {
      lt: "Nuimame seną maišytuvą ir sumontuojame naują su naujomis žarnelėmis",
      en: "Remove the old tap and fit the new one with new flexible hoses",
      ru: "Снимаем старый смеситель и ставим новый с новой подводкой",
    },
    faq3: {
      lt: {
        q: "Ar maišytuvą pirkti pačiam, ar atveš meistras?",
        a: "Galima abiem būdais. Jei perkate patys, pasitikrinkite tvirtinimo tipą: virtuvės ir praustuvo maišytuvai statomi į vieną skylę, vonios dažniausiai tvirtinami prie sienos su 15 cm atstumu tarp jungčių. Jei norite, kad maišytuvą atvežtų meistras, parašykite tai užklausoje ir pridėkite seno maišytuvo nuotrauką.",
      },
      en: {
        q: "Should I buy the tap myself or can the plumber bring one?",
        a: "Either works. If you buy it yourself, check the fixing type: kitchen and basin taps sit in a single hole, bath mixers are usually wall-mounted with 15 cm between the connections. If you want the plumber to bring a tap, say so in the request and add a photo of the old one.",
      },
      ru: {
        q: "Покупать смеситель самому или его привезёт мастер?",
        a: "Можно и так, и так. Если покупаете сами, проверьте тип крепления: кухонные и для раковины ставятся в одно отверстие, для ванны обычно крепятся к стене с расстоянием 15 см между подводками. Если хотите, чтобы смеситель привёз мастер, напишите об этом в заявке и приложите фото старого.",
      },
    },
  },
  "santechnikas.indaploves-pajungimas": {
    blurb: {
      lt: "Indaplovei reikia trijų jungčių: šalto vandens su atskiru čiaupu, nuotekų į sifoną ar kanalizacijos atvadą ir įžemintos rozetės. Meistras prijungia žarnas, nuotekų žarną pakelia reikiamu aukščiu, kad vanduo negrįžtų atgal, išlygina indaplovę ir paleidžia bandomąjį ciklą. Įmontuojamai indaplovei papildomai pritvirtinamas baldinis fasadas.",
      en: "A dishwasher needs three connections: cold water with its own valve, a drain into the sink trap or a waste spigot, and an earthed socket. The plumber connects the hoses, loops the drain hose high enough to stop water flowing back, levels the machine and runs a test cycle. For an integrated dishwasher the furniture door panel is fitted as well.",
      ru: "Посудомоечной машине нужны три подключения: холодная вода с отдельным краном, слив в сифон или отвод канализации и заземлённая розетка. Мастер подключает шланги, поднимает сливной шланг на нужную высоту, чтобы вода не шла обратно, выравнивает машину и запускает тестовый цикл. У встраиваемой машины дополнительно крепится мебельный фасад.",
    },
    seo: {
      lt: { h1: "Indaplovės pajungimas", job: "indaplovės pajungimas" },
      en: {
        h1: "Dishwasher installation and hookup",
        job: "dishwasher installation",
      },
      ru: {
        h1: "Подключение посудомоечной машины",
        job: "подключение посудомоечной машины",
      },
    },
    focus: {
      lt: "Prijungiame indaplovę prie vandens, nuotekų ir patikriname sandarumą",
      en: "Connect the dishwasher to water and drain and check for leaks",
      ru: "Подключаем посудомоечную машину к воде и сливу и проверяем герметичность",
    },
    faq3: {
      lt: {
        q: "Ką daryti, jei virtuvėje nėra jungties indaplovei?",
        a: "Dažniausiai užtenka pakeisti sifoną į modelį su atvadu ir ant šalto vandens įsukti trišakį su čiaupu. Tai atliekama per tą patį vizitą, dalys skaičiuojamos atskirai. Jei iki vandens ar kanalizacijos toliau nei 1,5 m, parašykite atstumą užklausoje — reikės ilgesnių žarnų.",
      },
      en: {
        q: "What if the kitchen has no dishwasher connection?",
        a: "Usually it is enough to swap the sink trap for one with a spigot and add a tee with a valve on the cold supply. That is done in the same visit; parts are billed separately. If water or drainage is more than 1.5 m away, give the distance in the request because longer hoses will be needed.",
      },
      ru: {
        q: "Что делать, если на кухне нет подключения для посудомойки?",
        a: "Обычно достаточно заменить сифон на модель с отводом и поставить на холодную воду тройник с краном. Это делается за тот же визит, детали считаются отдельно. Если до воды или канализации больше 1,5 м, укажите расстояние в заявке — понадобятся более длинные шланги.",
      },
    },
  },
  "santechnikas.radiatoriaus-keitimas": {
    blurb: {
      lt: "Seną ketaus ar surūdijusį plieninį radiatorių keičiant nauju, svarbiausia parinkti tokį patį atstumą tarp jungčių ir panašią galią. Meistras atjungia seną radiatorių, pakabina naują ant laikiklių, sumontuoja ventilius su termostatine galvute ir patikrina sandarumą. Daugiabutyje stovą prieš darbą turi uždaryti ir nuleisti namo šildymo sistemos prižiūrėtojas, todėl keitimą paprasčiausia planuoti ne šildymo sezonu.",
      en: "When an old cast-iron or rusted steel radiator is replaced, the key is matching the distance between connections and a similar heat output. The plumber disconnects the old radiator, hangs the new one on brackets, fits valves with a thermostatic head and checks for leaks. In an apartment block the riser has to be shut and drained by the building's heating maintenance company first, so the swap is easiest to plan outside the heating season.",
      ru: "При замене старого чугунного или ржавого стального радиатора главное — подобрать то же межосевое расстояние и близкую мощность. Мастер отключает старый радиатор, вешает новый на кронштейны, ставит вентили с термоголовкой и проверяет герметичность. В многоквартирном доме стояк перед работой должна перекрыть и слить организация, обслуживающая отопление дома, поэтому замену проще планировать вне отопительного сезона.",
    },
    seo: {
      lt: {
        h1: "Radiatoriaus keitimas ir montavimas",
        job: "radiatoriaus keitimas",
      },
      en: {
        h1: "Radiator replacement and installation",
        job: "radiator replacement",
      },
      ru: {
        h1: "Замена и установка радиатора отопления",
        job: "замена радиатора",
      },
    },
    focus: {
      lt: "Nuimame seną radiatorių ir sumontuojame naują su ventiliais",
      en: "Remove the old radiator and fit the new one with valves",
      ru: "Снимаем старый радиатор и ставим новый с вентилями",
    },
    faq3: {
      lt: {
        q: "Ar galima keisti radiatorių šildymo sezono metu?",
        a: "Galima, bet daugiabutyje reikia iš anksto susitarti su namo administratoriumi ar šildymo sistemos prižiūrėtoju, kad uždarytų ir nuleistų stovą; už tai jie dažnai ima atskirą mokestį. Jei prie radiatoriaus yra abu uždaromieji ventiliai ir jie laiko, radiatorių galima pakeisti nenuleidžiant stovo. Individualiame name sistemą nuleidžia pats meistras.",
      },
      en: {
        q: "Can a radiator be replaced during the heating season?",
        a: "Yes, but in an apartment block you need to arrange in advance for the building administrator or heating maintenance company to shut and drain the riser, and they often charge a separate fee. If the radiator has both isolating valves and they hold, it can be swapped without draining the riser. In a private house the plumber drains the system himself.",
      },
      ru: {
        q: "Можно ли менять радиатор в отопительный сезон?",
        a: "Можно, но в многоквартирном доме нужно заранее договориться с администратором дома или обслуживающей отопление организацией, чтобы перекрыли и слили стояк; за это часто берут отдельную плату. Если у радиатора есть оба запорных вентиля и они держат, его можно заменить без слива стояка. В частном доме систему сливает сам мастер.",
      },
    },
  },
  "santechnikas.vonios-silikonavimas": {
    blurb: {
      lt: "Pajuodęs ar atšokęs silikonas aplink vonią, dušo padėklą ar praustuvą praleidžia vandenį už plytelių ir pas kaimynus. Meistras pašalina seną silikoną, nuvalo ir išdžiovina siūlę, tada užtepa naują sanitarinį silikoną su priedais nuo pelėsio. Užklausoje parašykite, kiek maždaug metrų siūlių reikia atnaujinti, ir pridėkite nuotrauką.",
      en: "Blackened or peeling silicone around a bath, shower tray or basin lets water get behind the tiles and down to the neighbours. The pro removes the old silicone, cleans and dries the joint, then applies new sanitary silicone with mould inhibitor. Tell us roughly how many metres of joint need redoing and add a photo.",
      ru: "Почерневший или отошедший силикон вокруг ванны, душевого поддона или раковины пропускает воду за плитку и к соседям. Мастер удаляет старый силикон, очищает и сушит шов, затем наносит новый санитарный силикон с добавками от плесени. В заявке укажите, сколько примерно метров швов нужно обновить, и приложите фото.",
    },
    seo: {
      lt: {
        h1: "Vonios silikonavimas – silikono keitimas",
        job: "vonios siūlių silikonavimas",
      },
      en: {
        h1: "Bathroom silicone resealing",
        job: "bathroom resealing",
      },
      ru: {
        h1: "Замена силикона в ванной",
        job: "замена силикона в ванной",
      },
    },
    focus: {
      lt: "Pašaliname seną silikoną ir užsandariname vonios ar dušo siūles iš naujo",
      en: "Strip the old silicone and reseal the bath or shower joints",
      ru: "Удаляем старый силикон и заново герметизируем швы ванны или душа",
    },
    faq3: {
      lt: {
        q: "Kada po silikonavimo galima naudotis vonia ar dušu?",
        a: "Sanitarinis silikonas paviršiuje sustingsta per kelias valandas, bet visiškai sukietėja maždaug per parą, todėl vonia ar dušu geriau nesinaudoti 24 valandas. Prieš meistro atvykimą siūlė turi būti sausa — nesimaudykite bent kelias valandas iki vizito.",
      },
      en: {
        q: "When can I use the bath or shower after resealing?",
        a: "Sanitary silicone skins over within a few hours but takes about a day to cure fully, so it is best not to use the bath or shower for 24 hours. The joint has to be dry before the pro arrives, so avoid showering for at least a few hours before the visit.",
      },
      ru: {
        q: "Когда после замены силикона можно пользоваться ванной или душем?",
        a: "Санитарный силикон схватывается на поверхности за несколько часов, но полностью твердеет примерно за сутки, поэтому ванной или душем лучше не пользоваться 24 часа. К приезду мастера шов должен быть сухим — не мойтесь хотя бы несколько часов до визита.",
      },
    },
  },
  "elektrikas.kaitlentes-orkaites-pajungimas": {
    blurb: {
      lt: "Elektrinė ar indukcinė kaitlentė dažniausiai jungiama ne į rozetę, o tiesiai prie atskiros linijos su savo automatu; orkaitei paprastai užtenka įžemintos rozetės. Elektrikas patikrina linijos kabelį ir automatą, prijungia kaitlentę pagal gamintojo schemą (viena ar trys fazės) ir išbando visas kaitvietes. Dujinių kaitlenčių nejungiame — tai gali daryti tik atestuoti dujų specialistai.",
      en: "An electric or induction hob is usually wired not into a socket but straight to its own circuit with a dedicated breaker; an oven normally just needs an earthed socket. The electrician checks the circuit cable and breaker, wires the hob to the manufacturer's diagram (single or three phase) and tests every zone. We do not connect gas hobs: only certified gas engineers may do that.",
      ru: "Электрическую или индукционную варочную панель обычно подключают не в розетку, а напрямую к отдельной линии со своим автоматом; духовке, как правило, достаточно заземлённой розетки. Электрик проверяет кабель линии и автомат, подключает панель по схеме производителя (одна или три фазы) и проверяет все конфорки. Газовые панели мы не подключаем — это вправе делать только аттестованные газовые специалисты.",
    },
    seo: {
      lt: {
        h1: "Kaitlentės ir orkaitės pajungimas",
        job: "kaitlentės ar orkaitės pajungimas",
      },
      en: {
        h1: "Hob and oven installation",
        job: "hob or oven installation",
      },
      ru: {
        h1: "Подключение варочной панели и духовки",
        job: "подключение варочной панели или духовки",
      },
    },
    focus: {
      lt: "Prijungiame kaitlentę ar orkaitę prie tinkamos linijos ir išbandome",
      en: "Wire the hob or oven to a suitable circuit and test it",
      ru: "Подключаем варочную панель или духовку к подходящей линии и проверяем",
    },
    faq3: {
      lt: {
        q: "Ar indukcinei kaitlentei reikia atskiros linijos?",
        a: "Beveik visada taip. Įprasta 60 cm indukcinė kaitlentė naudoja apie 7 kW, tad jai reikia atskiro kabelio nuo skydelio su savo automatu; į paprastą rozetę jungiamos tik mažos galios kaitlentės, kurios parduodamos su kištuku. Užklausoje parašykite kaitlentės galią iš etiketės ir ar virtuvėje jau yra išvestas kabelis.",
      },
      en: {
        q: "Does an induction hob need its own circuit?",
        a: "Almost always. A standard 60 cm induction hob draws about 7 kW, so it needs a dedicated cable from the consumer unit with its own breaker; only low-power hobs sold with a plug go into an ordinary socket. In the request give the hob's power from the rating label and say whether a cable is already in place in the kitchen.",
      },
      ru: {
        q: "Нужна ли индукционной панели отдельная линия?",
        a: "Почти всегда да. Обычная индукционная панель 60 см потребляет около 7 кВт, поэтому ей нужен отдельный кабель от щитка со своим автоматом; в обычную розетку включают только маломощные панели, которые продаются с вилкой. В заявке укажите мощность панели с этикетки и выведен ли уже кабель на кухне.",
      },
    },
  },
  "meistras.langu-remontas": {
    blurb: {
      lt: "Plastikinius langus dažniausiai tenka taisyti dėl lūžusios ar užstrigusios rankenos, nusvirusios varčios, sugedusių žirklių ar išsiderinusios furnitūros, kai langas atsidaro iš karto abiem padėtimis arba nebeužsidaro. Langų meistras tokį remontą atlieka vietoje: pakeičia sugedusią dalį, sutepa ir sureguliuoja furnitūrą. Užklausoje parašykite, kiek langų ir kas jiems nutiko, pridėkite rankenos ir vyrių nuotrauką.",
      en: "PVC windows most often need repair because of a broken or stuck handle, a dropped sash, failed scissor hinges or hardware that has gone out of adjustment, so the window opens in both tilt and turn at once or will not close. A window fitter fixes this on site: replaces the failed part, then lubricates and adjusts the hardware. Tell us how many windows and what happened, and add a photo of the handle and hinges.",
      ru: "Пластиковые окна чаще всего ремонтируют из-за сломанной или заклинившей ручки, провисшей створки, вышедших из строя ножниц или разрегулированной фурнитуры, когда окно открывается сразу в двух положениях или не закрывается. Мастер по окнам делает такой ремонт на месте: меняет сломанную деталь, смазывает и регулирует фурнитуру. В заявке укажите, сколько окон и что случилось, приложите фото ручки и петель.",
    },
    seo: {
      lt: {
        h1: "Plastikinių langų remontas ir taisymas",
        job: "plastikinių langų remontas",
      },
      en: { h1: "Window repair", job: "window repair" },
      ru: { h1: "Ремонт пластиковых окон", job: "ремонт пластиковых окон" },
    },
    focus: {
      lt: "Pataisome rankenas, furnitūrą ir nusvirusias langų varčias",
      en: "Fix window handles, hardware and dropped sashes",
      ru: "Чиним ручки, фурнитуру и провисшие створки окон",
    },
    faq3: {
      lt: {
        q: "Langas atsidarė iš karto abiem padėtimis — ar jis sugedo?",
        a: "Dažniausiai ne. Taip nutinka, kai rankena pasukama, kol varčia dar atvira. Prispauskite varčios viršutinį kampą prie rėmo, pasukite rankeną į varstymo padėtį ir uždarykite langą. Jei tai kartojasi arba rankena nebesisuka, furnitūrą reikia sureguliuoti arba pakeisti blokatorių — tai langų meistro darbas.",
      },
      en: {
        q: "The window opened in tilt and turn at once. Is it broken?",
        a: "Usually not. It happens when the handle is turned while the sash is still open. Press the top corner of the sash against the frame, turn the handle to the turn position and close the window. If it keeps happening or the handle will not move, the hardware needs adjusting or the handle lock replacing, which is a job for a window fitter.",
      },
      ru: {
        q: "Окно открылось сразу в двух положениях — оно сломалось?",
        a: "Чаще всего нет. Так бывает, когда ручку поворачивают при ещё открытой створке. Прижмите верхний угол створки к раме, поверните ручку в положение открывания и закройте окно. Если это повторяется или ручка не поворачивается, фурнитуру нужно отрегулировать или заменить блокиратор — это работа мастера по окнам.",
      },
    },
  },
  "meistras.langu-tarpiniu-keitimas": {
    blurb: {
      lt: "Langų tarpinės per 8–10 metų sukietėja, suskilinėja ir nebeprisispaudžia, todėl pro langą pučia, girdisi gatvė, o žiemą rasoja stiklas. Meistras ištraukia senas tarpines iš varčios ir rėmo, įstato naujas pagal lango profilį ir sureguliuoja prispaudimą. Tarpinės kainuoja atskirai ir skaičiuojamos metrais, todėl užklausoje parašykite, kiek langų ir balkono durų norite sutvarkyti.",
      en: "Window seals harden, crack and stop compressing after 8–10 years, so the window lets in draughts and street noise and the glass mists up in winter. The fitter pulls the old gaskets out of the sash and frame, fits new ones matched to the window profile and adjusts the closing pressure. Gaskets are billed separately by the metre, so tell us how many windows and balcony doors you want done.",
      ru: "Уплотнители окон за 8–10 лет твердеют, трескаются и перестают прижиматься, поэтому из окна дует, слышна улица, а зимой запотевает стекло. Мастер вынимает старые уплотнители из створки и рамы, ставит новые под профиль окна и регулирует прижим. Уплотнитель оплачивается отдельно и считается метрами, поэтому в заявке укажите, сколько окон и балконных дверей нужно сделать.",
    },
    seo: {
      lt: {
        h1: "Langų tarpinių keitimas",
        job: "langų tarpinių keitimas",
      },
      en: {
        h1: "Window seal and gasket replacement",
        job: "window seal replacement",
      },
      ru: {
        h1: "Замена уплотнителей на окнах",
        job: "замена уплотнителей на окнах",
      },
    },
    focus: {
      lt: "Pakeičiame sukietėjusias langų ir balkono durų tarpines naujomis",
      en: "Replace hardened window and balcony door gaskets with new ones",
      ru: "Меняем затвердевшие уплотнители окон и балконных дверей на новые",
    },
    faq3: {
      lt: {
        q: "Kaip suprasti, kad tarpines reikia keisti, o ne tik reguliuoti?",
        a: "Suspauskite tarpinę pirštais: gera yra minkšta ir iš karto atsistato, sena — kieta, suplokštėjusi arba sutrūkinėjusi kampuose. Dar vienas testas — uždarykite langą prispaudę popieriaus lapą: jei lapas lengvai išsitraukia ir po reguliavimo, tarpinė nebesandarina. Jei tarpinės dar elastingos, dažnai užtenka langų reguliavimo.",
      },
      en: {
        q: "How do I know the seals need replacing, not just adjusting?",
        a: "Squeeze the gasket between your fingers: a good one is soft and springs back, an old one is hard, flattened or cracked at the corners. Another test is to shut the window on a sheet of paper: if the paper still slides out easily after adjustment, the gasket no longer seals. If the gaskets are still elastic, a window adjustment is often enough.",
      },
      ru: {
        q: "Как понять, что уплотнители нужно менять, а не только регулировать окно?",
        a: "Сожмите уплотнитель пальцами: хороший мягкий и сразу восстанавливает форму, старый — твёрдый, сплющенный или потрескавшийся в углах. Ещё один тест — закройте окно, зажав лист бумаги: если лист легко вытягивается и после регулировки, уплотнитель больше не держит. Если уплотнители ещё эластичны, часто хватает регулировки окон.",
      },
    },
  },
  "meistras.duru-atrakinimas": {
    blurb: {
      lt: "Užsitrenkė durys, raktas nulūžo spynoje ar cilindras nebesisuka — meistras atrakina duris stengdamasis nesugadinti nei varčios, nei spynos, o jei cilindras nebetinkamas, tą patį vizitą jį pakeičia. Dirbame darbo valandomis nuo 7 iki 18 val.; užklausoje pažymėkite „Skubu“, kad meistro ieškotume iš karto. Prieš atrakinant meistras paprašys patvirtinti, kad turite teisę patekti į būstą.",
      en: "The door slammed shut, the key snapped in the lock or the cylinder will not turn: the locksmith opens the door aiming to leave both the door and the lock undamaged, and if the cylinder is beyond use he replaces it in the same visit. We work during working hours, 7:00 to 18:00; mark the request as urgent so we start looking for a pro straight away. Before opening, the locksmith will ask you to confirm that you have the right to enter the home.",
      ru: "Дверь захлопнулась, ключ сломался в замке или цилиндр не проворачивается — мастер вскрывает дверь, стараясь не повредить ни полотно, ни замок, а если цилиндр больше не годится, меняет его за тот же визит. Работаем в рабочие часы с 7 до 18; отметьте в заявке «Срочно», чтобы мы начали искать мастера сразу. Перед вскрытием мастер попросит подтвердить, что у вас есть право войти в жильё.",
    },
    seo: {
      lt: {
        h1: "Durų atrakinimas ir spynų atidarymas",
        job: "durų atrakinimas",
      },
      en: {
        h1: "Door unlocking and lockout help",
        job: "door unlocking",
      },
      ru: {
        h1: "Вскрытие дверей и замков",
        job: "вскрытие двери",
      },
    },
    focus: {
      lt: "Atrakiname užsitrenkusias duris ar užstrigusią spyną, jei reikia, pakeičiame cilindrą",
      en: "Open a slammed door or jammed lock and replace the cylinder if needed",
      ru: "Вскрываем захлопнувшуюся дверь или заклинивший замок, при необходимости меняем цилиндр",
    },
    faq3: {
      lt: {
        q: "Ar atrakinsite duris naktį?",
        a: "Ne. Atvažiuoja.lt meistrai atvyksta darbo valandomis nuo 7 iki 18 val., todėl vėlai vakare ar naktį kreipkitės į budinčią avarinio atrakinimo tarnybą. Mes tinkame, kai galite palaukti iki darbo valandų: užstrigo vidaus ar sandėliuko durys, spyna stringa vis dažniau arba pametėte antrą raktą ir norite pakeisti cilindrą.",
      },
      en: {
        q: "Do you open doors at night?",
        a: "No. Atvažiuoja.lt pros come during working hours, 7:00 to 18:00, so late in the evening or at night call a 24-hour emergency locksmith. We are the right choice when you can wait for working hours: an interior or storage door is stuck, the lock jams more and more often, or you lost the spare key and want the cylinder changed.",
      },
      ru: {
        q: "Вскрываете ли вы двери ночью?",
        a: "Нет. Мастера Atvažiuoja.lt приезжают в рабочие часы с 7 до 18, поэтому поздно вечером или ночью обращайтесь в круглосуточную аварийную службу вскрытия. Мы подходим, когда можно подождать до рабочих часов: заклинила межкомнатная дверь или дверь кладовки, замок заедает всё чаще или вы потеряли второй ключ и хотите сменить цилиндр.",
      },
    },
  },
  "meistras.gartraukio-montavimas": {
    blurb: {
      lt: "Gartraukis tvirtinamas prie sienos arba įmontuojamas į spintelę virš kaitlentės gamintojo nurodytame aukštyje, dažniausiai 65–75 cm. Meistras pritvirtina korpusą, sujungia ortakį su ventiliacijos kanalu arba paruošia recirkuliacinį režimą su anglies filtrais ir prijungia prie rozetės. Užklausoje parašykite gartraukio tipą (sieninis, įmontuojamas ar salos) ir ar virtuvėje jau yra ventiliacijos anga.",
      en: "A cooker hood is fixed to the wall or built into the cabinet above the hob at the height the manufacturer specifies, usually 65–75 cm. The pro fixes the body, connects the duct to the ventilation shaft or sets the hood up for recirculation with carbon filters, and plugs it in. Tell us the hood type (wall, built-in or island) and whether the kitchen already has a ventilation outlet.",
      ru: "Вытяжка крепится к стене или встраивается в шкаф над варочной панелью на высоте, указанной производителем, обычно 65–75 см. Мастер крепит корпус, соединяет воздуховод с вентиляционным каналом или настраивает режим рециркуляции с угольными фильтрами и подключает к розетке. В заявке укажите тип вытяжки (настенная, встраиваемая или островная) и есть ли на кухне вентиляционное отверстие.",
    },
    seo: {
      lt: {
        h1: "Gartraukio montavimas ir pajungimas",
        job: "gartraukio montavimas",
      },
      en: {
        h1: "Cooker hood installation",
        job: "cooker hood installation",
      },
      ru: {
        h1: "Установка и подключение вытяжки",
        job: "установка вытяжки",
      },
    },
    focus: {
      lt: "Pritvirtiname gartraukį, prijungiame ortakį ir elektrą",
      en: "Fix the hood, connect the duct and the power",
      ru: "Крепим вытяжку, подключаем воздуховод и электричество",
    },
    faq3: {
      lt: {
        q: "Ar gartraukį galima jungti į buto ventiliacijos kanalą?",
        a: "Daugumoje daugiabučių galima, bet anga neturi būti visiškai uždengta — butui vis tiek reikalinga natūrali ventiliacija, todėl statomos grotelės su atbuliniu vožtuvu. Kai kuriuose namuose bendrija to neleidžia; tada renkamasi recirkuliacinį režimą su anglies filtrais, kuriam ortakio nereikia.",
      },
      en: {
        q: "Can the hood be ducted into the flat's ventilation shaft?",
        a: "In most apartment blocks yes, but the outlet must not be fully blocked, because the flat still needs natural ventilation, so a grille with a non-return flap is fitted. In some buildings the homeowners' association does not allow it; then the hood runs in recirculation mode with carbon filters and needs no duct.",
      },
      ru: {
        q: "Можно ли подключать вытяжку к вентиляционному каналу квартиры?",
        a: "В большинстве многоквартирных домов можно, но отверстие нельзя закрывать полностью — квартире всё равно нужна естественная вентиляция, поэтому ставят решётку с обратным клапаном. В некоторых домах товарищество этого не разрешает; тогда выбирают режим рециркуляции с угольными фильтрами, которому воздуховод не нужен.",
      },
    },
  },
  "meistras.zaliuziu-roletu-montavimas": {
    blurb: {
      lt: "Roletus, žaliuzes ir romanetes galima tvirtinti prie lango varčios, rėmo, sienos arba lubų — nuo to priklauso, ar reikės gręžti. Meistras išmatuoja, pritvirtina laikiklius pagal lygį, sumontuoja užuolaidą ir sureguliuoja mechanizmą, kad ji kiltų tiesiai. Užklausoje nurodykite langų skaičių, užuolaidų tipą (roletai, diena–naktis, horizontalios ar vertikalios žaliuzės) ir ar jos jau nupirktos.",
      en: "Roller blinds, Venetian blinds and Roman blinds can be fixed to the window sash, the frame, the wall or the ceiling, which decides whether drilling is needed. The pro measures up, fixes the brackets level, hangs the blind and adjusts the mechanism so it rolls straight. Tell us the number of windows, the blind type (roller, day-night, horizontal or vertical) and whether you already have them.",
      ru: "Рулонные шторы, жалюзи и римские шторы можно крепить на створку окна, раму, стену или потолок — от этого зависит, придётся ли сверлить. Мастер делает замеры, крепит кронштейны по уровню, вешает штору и регулирует механизм, чтобы она поднималась ровно. В заявке укажите число окон, тип (рулонные, день–ночь, горизонтальные или вертикальные жалюзи) и куплены ли они.",
    },
    seo: {
      lt: {
        h1: "Roletų ir žaliuzių montavimas",
        job: "roletų ar žaliuzių montavimas",
      },
      en: {
        h1: "Blinds and roller blind installation",
        job: "blinds installation",
      },
      ru: {
        h1: "Установка жалюзи и рулонных штор",
        job: "установка жалюзи или рулонных штор",
      },
    },
    focus: {
      lt: "Sumontuojame roletus, žaliuzes ar romanetes ant lango, sienos ar lubų",
      en: "Fit roller, Venetian or Roman blinds to the window, wall or ceiling",
      ru: "Монтируем рулонные шторы, жалюзи или римские шторы на окно, стену или потолок",
    },
    faq3: {
      lt: {
        q: "Ar roletus galima sumontuoti negręžiant lango?",
        a: "Taip, jei roletai skirti tvirtinti ant varstomos varčios: jie užkabinami specialiais laikikliais arba klijuojami dvipuse juosta, tad plastikinio lango rėmas lieka nepažeistas. Ant nevarstomų langų, sienos ar lubų laikikliai tvirtinami varžtais. Nuomojamame bute verta rinktis kabinamus roletus.",
      },
      en: {
        q: "Can roller blinds be fitted without drilling the window?",
        a: "Yes, if the blinds are made for opening sashes: they hook on with special brackets or stick on with double-sided tape, so the PVC frame stays intact. On fixed windows, walls or ceilings the brackets are screwed in. In a rented flat, hook-on blinds are the safer choice.",
      },
      ru: {
        q: "Можно ли установить рулонные шторы без сверления окна?",
        a: "Да, если шторы рассчитаны на открывающуюся створку: они навешиваются на специальные кронштейны или клеятся на двусторонний скотч, и рама пластикового окна остаётся целой. На глухие окна, стену или потолок кронштейны крепят шурупами. В съёмной квартире лучше выбирать навесные шторы.",
      },
    },
  },
};

function pick<T>(select: (job: JobCopy) => T): Record<string, T> {
  return Object.fromEntries(
    Object.entries(jobs2026).map(([key, job]) => [key, select(job)]),
  );
}

export const jobs2026Blurbs = (lang: Lang) => pick((job) => job.blurb[lang]);
export const jobs2026Seo = (lang: Lang) => pick((job) => job.seo[lang]);
export const jobs2026Focus = (lang: Lang) => pick((job) => job.focus[lang]);
export const jobs2026Faq3 = (lang: Lang) => pick((job) => job.faq3[lang]);
