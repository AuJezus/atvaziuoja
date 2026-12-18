/** Per-problem FAQ q3 answers + category-specific whatWeDo for SEO uniqueness. */

export const categoryWhatWeDoLt: Record<string, (price: string | null) => string[]> = {
  santechnikas: (price) => [
    "Užsukame vandenį, apžiūrime vamzdyną ir nustatome gedimo vietą",
    `Sutvarkome su savo įrankiais${price ? ` (orientyras ${price} už darbą)` : ""}`,
    "Patikriname, ar nėra nuotėkio, ir paaiškiname, ar reikia dalių",
    "Paliekame sausą darbo vietą ir atsakome į klausimus",
  ],
  elektrikas: (price) => [
    "Patikriname skydelį ir matuojame linijas saugiai",
    `Atliekame elektros darbą pagal normas${price ? `, orientyras ${price}` : ""}`,
    "Paaiškiname, ar reikia keisti automatus, laidus ar tik tašką",
    "Paliekame tvarkingą skydelį / tašką ir trumpai instruktuojame",
  ],
  baldininkas: (price) => [
    "Patikriname pakuotę ar esamus baldus ir išplanuojame surinkimą",
    `Surenkame / sumontuojame pagal instrukciją${price ? ` (${price} už darbą)` : ""}`,
    "Išlyginame, sureguliuojame dureles ir tvirtiname kur reikia",
    "Surenkame atliekas ir paaiškiname priežiūrą",
  ],
  dazytojas: (price) => [
    "Paruošiame paviršių: apsauga, glaistas ar gruntas pagal būklę",
    `Dažome / klijuojame sluoksniais${price ? `, orientyras ${price}` : ""}`,
    "Patikriname, ar nėra dryžių ir ar spalva vienoda",
    "Sutvarkome apsaugas ir paliekame vėdinti",
  ],
  meistras: (price) => [
    "Apžiūrime visus nurodytus taškus vieno vizito metu",
    `Atliekame smulkius remonto darbus${price ? ` (${price})` : ""}`,
    "Paaiškiname, jei reikia specialisto (santechniko / elektriko)",
    "Paliekame tvarką ir pasiūlome, ką verta sutvarkyti kartu",
  ],
  valymas: (price) => [
    "Įvertiname plotą ir prioritetines zonas",
    `Išvalome sutartą apimtį${price ? ` (orientyras ${price})` : ""}`,
    "Naudojame tinkamas priemones paviršiams ir prietaisams",
    "Išnešame šiukšles pagal susitarimą ir paliekame vėdinti",
  ],
  sodas: (price) => [
    "Įvertiname sklypą, augalus ar sniego plotą",
    `Atliekame darbą su tinkama technika${price ? ` (${price})` : ""}`,
    "Surenkame nupjautą žolę / šakas, jei susitarta",
    "Trumpai patariame dėl kito sezono priežiūros",
  ],
};

export const categoryWhatWeDoEn: Record<string, (price: string | null) => string[]> = {
  santechnikas: (price) => [
    "Shut off water if needed, inspect the pipework and locate the fault",
    `Fix it with our own tools${price ? ` (indicative ${price} for labour)` : ""}`,
    "Check for leaks and explain whether parts are needed",
    "Leave the area dry and answer your questions",
  ],
  elektrikas: (price) => [
    "Check the consumer unit and measure circuits safely",
    `Carry out the electrical work to code${price ? `, indicative ${price}` : ""}`,
    "Explain whether breakers, wiring or only the point need changing",
    "Leave the board/point tidy and give a short briefing",
  ],
  baldininkas: (price) => [
    "Check the pack or existing furniture and plan the assembly",
    `Assemble / install to the instructions${price ? ` (${price} labour)` : ""}`,
    "Level, adjust doors and fix to the wall where needed",
    "Bag packaging waste and explain care tips",
  ],
  dazytojas: (price) => [
    "Prep surfaces: protection, filler or primer as needed",
    `Paint / hang wallpaper in proper coats${price ? `, indicative ${price}` : ""}`,
    "Check for streaks and even colour",
    "Remove protection and leave the room to ventilate",
  ],
  meistras: (price) => [
    "Inspect every job on your list in one visit",
    `Handle the small repairs${price ? ` (${price})` : ""}`,
    "Flag if a plumber or electrician is needed instead",
    "Leave the area tidy and suggest what to bundle next time",
  ],
  valymas: (price) => [
    "Assess the area and priority zones",
    `Clean the agreed scope${price ? ` (indicative ${price})` : ""}`,
    "Use products suited to surfaces and appliances",
    "Take out rubbish if agreed and leave the flat airing",
  ],
  sodas: (price) => [
    "Assess the plot, plants or snow area",
    `Do the work with the right equipment${price ? ` (${price})` : ""}`,
    "Collect clippings or branches if agreed",
    "Brief advice on next-season care",
  ],
};

export const categoryWhatWeDoRu: Record<string, (price: string | null) => string[]> = {
  santechnikas: (price) => [
    "При необходимости перекрываем воду, осматриваем трубы и находим место поломки",
    `Устраняем своими инструментами${price ? ` (ориентир ${price} за работу)` : ""}`,
    "Проверяем, нет ли протечки, и объясняем, нужны ли детали",
    "Оставляем место сухим и отвечаем на вопросы",
  ],
  elektrikas: (price) => [
    "Проверяем щиток и безопасно измеряем линии",
    `Выполняем электроработы по нормам${price ? `, ориентир ${price}` : ""}`,
    "Объясняем, менять ли автоматы, проводку или только точку",
    "Оставляем щиток/точку в порядке и коротко инструктируем",
  ],
  baldininkas: (price) => [
    "Проверяем комплектацию или мебель и планируем сборку",
    `Собираем / монтируем по инструкции${price ? ` (${price} за работу)` : ""}`,
    "Выравниваем, регулируем двери и крепим к стене при необходимости",
    "Убираем упаковку и даём советы по уходу",
  ],
  dazytojas: (price) => [
    "Готовим поверхность: защита, шпаклёвка или грунт по состоянию",
    `Красим / клеим обои слоями${price ? `, ориентир ${price}` : ""}`,
    "Проверяем, нет ли полос и ровный ли цвет",
    "Убираем защиту и оставляем проветривать",
  ],
  meistras: (price) => [
    "Осматриваем все пункты списка за один визит",
    `Делаем мелкий ремонт${price ? ` (${price})` : ""}`,
    "Подскажем, если нужен сантехник или электрик",
    "Оставляем порядок и предлагаем, что объединить в следующий раз",
  ],
  valymas: (price) => [
    "Оцениваем площадь и приоритетные зоны",
    `Убираем согласованный объём${price ? ` (ориентир ${price})` : ""}`,
    "Используем средства, подходящие поверхностям и технике",
    "Выносим мусор по договорённости и оставляем проветривать",
  ],
  sodas: (price) => [
    "Оцениваем участок, растения или зону снега",
    `Выполняем работу подходящей техникой${price ? ` (${price})` : ""}`,
    "Собираем скошенную траву / ветки, если договорились",
    "Кратко советуем по уходу в следующем сезоне",
  ],
};

/** FAQ q3 question is shared; answers are unique per problem. */
export const faqQ3Lt: Record<string, { q: string; a: string }> = {
  "santechnikas.uzsikimusi-kanalizacija": {
    q: "Kada kviesti santechniką dėl užsikimšimo?",
    a: "Kai vanduo stovi kriauklėje ar vonioje, kyla atgal arba iš trapo sklinda kvapas, o paprasta spiralė ar pompa nepadeda. Nelaukite, kol užliesite savo ar kaimynų butą.",
  },
  "santechnikas.teka-ciaupas": {
    q: "Ar lašantį čiaupą galima palikti „vėliau“?",
    a: "Trumpam — taip, bet per savaites išauga sąskaita ir rizikuojate sugadinti kriauklę. Jei laša nuolat arba vanduo sunkiasi ties maišytuvo pagrindu, nedelskite.",
  },
  "santechnikas.bega-vanduo-tualete": {
    q: "Kada tualeto bakelio bėgimas yra skubus?",
    a: "Kai vanduo bėga be perstojo ar girdimas naktį — tai šimtai litrų per savaitę. Sutvarkymas dažnai pigesnis už mėnesio sąskaitos skirtumą.",
  },
  "santechnikas.klozeto-keitimas": {
    q: "Kada keisti klozetą, o ne taisyti?",
    a: "Kai skilęs korpusas, nebėra sandarumo prie išvado arba senas modelis nebeleidžia pakeisti armatūros. Naują klozetą turėkite bute prieš vizitą.",
  },
  "santechnikas.boileris": {
    q: "Kada boilerio gedimas pavojingas?",
    a: "Kai iš boilerio teka vanduo arba jis stipriai ūžia ir traška. Nutekėjęs vanduo gali užlieti kaimynus apačioje, todėl užsukite boilerio vandens čiaupą ir nedelskite.",
  },
  "santechnikas.radiatorius": {
    q: "Kada kviesti dėl šalto ar tekančio radiatoriaus?",
    a: "Sezono metu — kai radiatorius šaltas, o kiti karšti, arba kai matote lašus po jungtimi. Tekantį ventilį užsukite iškart ir kvieskite.",
  },
  "santechnikas.skalbimo-masinos-pajungimas": {
    q: "Ar galima pajungti skalbimo mašiną patiems?",
    a: "Tik jei esate tikri dėl sifono ir čiaupo. Klaidingas nuotekų jungimas dažnai baigiasi užliejimu — meistras patikrina sandarumą vietoje.",
  },
  "elektrikas.nera-sroves": {
    q: "Kada nekartoti skydelio bandymų?",
    a: "Jei automatas išmuša iš karto po įjungimo — sustokite. Kartojimas gali pažeisti laidus. Aprašykite simptomus ir kvieskite elektriką.",
  },
  "elektrikas.kistukinis-lizdas": {
    q: "Ar kibirkščiuojantis lizdas gali palaukti?",
    a: "Ne — tai gaisro rizika. Išjunkite liniją skydelyje, jei galite, ir kvieskite elektriką keisti lizdą bei patikrinti jungtis.",
  },
  "elektrikas.sviestuvas": {
    q: "Kada šviestuvą montuoti meistrui, ne savarankiškai?",
    a: "Kai šviestuvas sunkus, lubos gipso kartono arba reikia pailginti ar perjungti laidus. Blogai pritvirtintas šviestuvas gali nukristi.",
  },
  "elektrikas.jungiklis": {
    q: "Kada jungiklio keitimas sudėtingesnis?",
    a: "Kai yra dviejų krypčių schema, protingas jungiklis arba aliuminio laidai. Tokiais atvejais laidus lengva supainioti, todėl darbą geriau patikėti elektrikui.",
  },
  "elektrikas.saugikliai-skydelis": {
    q: "Kada skydelio tvarkymas būtinas?",
    a: "Kai seni kamštiniai saugikliai, dažnai išmuša automatai arba matote įkaitusius kontaktus. Tai saugumo, o ne patogumo klausimas.",
  },
  "elektrikas.nuotekio-rele": {
    q: "Kodėl RCD išmuša ir ką daryti?",
    a: "Dažnai dėl drėgmės ar sugedusio prietaiso. Jei relė išmuša vėl ir vėl, elektrikas suras, kur nuteka srovė, ir prireikus pakeis relę.",
  },
  "elektrikas.buitines-technikos-pajungimas": {
    q: "Kada techniką turi jungti elektrikas?",
    a: "Kai reikia atskiros linijos (orkaitė, kaitlentė) arba nežinote skydelio galimybių. Per silpna linija kaista, o automatas nuolat išsijungia.",
  },
  "baldininkas.ikea-komoda-stalas": {
    q: "Kada verta kviesti surinkėją IKEA baldams?",
    a: "Kai nėra laiko, trūksta įrankių arba baldas turi daug detalių. Klaidos surinkime vėliau kainuoja daugiau nei vienas vizitas.",
  },
  "baldininkas.lova-sofa": {
    q: "Kodėl lovą ar sofą geriau rinkti meistrui?",
    a: "Rėmai sunkūs, o mechanizmai lengvai sulaužomi neteisingai surinkus. Meistras taip pat padeda išlyginti ant nelygių grindų.",
  },
  "baldininkas.spinta-pax": {
    q: "Kada PAX spintai būtinas montuotojas?",
    a: "Kai reikia tvirtinti prie sienos, durys stumdomos arba sienos nelygios. Blogai sumontuota spinta svyruoja, o jos durys nebeužsidaro lygiai.",
  },
  "baldininkas.virtuves-montavimas": {
    q: "Ar virtuvę galima montuoti be projekto?",
    a: "Geriau su brėžiniu ar užsakymo lapu. Be matmenų rizikuojate tarpais prie sienų ir netinkamai paliktomis vietomis buitinei technikai.",
  },
  "baldininkas.isardymas-kraustymas": {
    q: "Kada išardyti baldus prieš kraustymą?",
    a: "Kai baldai netelpa pro duris ar liftą, arba bijote įbrėžimų. Paženklintos detalės vėliau surenkamos greičiau naujame bute.",
  },
  "baldininkas.lentynu-kabinimas": {
    q: "Kodėl lentynai svarbu parinkti tinkamus kaiščius?",
    a: "Gipso kartonas ir betonas laiko skirtingai, o su netinkamais kaiščiais lentyna gali nukristi. Meistras parenka tvirtinimą pagal apkrovą.",
  },
  "baldininkas.baldu-remontas": {
    q: "Kada remontuoti baldą, o ne keisti?",
    a: "Kai genda vyriai, bėgeliai ar fasadas, bet korpusas sveikas. Gedimo nuotrauka padeda suprasti, kokios dalies reikės.",
  },
  "dazytojas.sienu-perdazymas": {
    q: "Kada užtenka tik perdažyti?",
    a: "Kai sienos lygios, be įtrūkimų ir seni dažai laikosi. Jei matosi „bangos“ ar dėmės — pirmiausia glaistas.",
  },
  "dazytojas.glaistymas-dazymas": {
    q: "Kodėl glaistymas užima daugiau laiko nei dažymas?",
    a: "Nes sluoksniai turi išdžiūti ir būti nušlifuoti. Skubėti čia reiškia matomas siūles po dažų — geriau planuoti kelias dienas.",
  },
  "dazytojas.lubu-dazymas": {
    q: "Kada lubų dažymas sudėtingesnis?",
    a: "Kai yra įtrūkimų, aukštos patalpos ar blizgus senas sluoksnis. Tada reikia glaisto ir saugaus pasiekimo — ne tik volelio.",
  },
  "dazytojas.sienos-ir-lubos": {
    q: "Ar verta dažyti sienas ir lubas kartu?",
    a: "Taip, jei atnaujinate kambarį prieš nuomą ar pardavimą — užtenka vieno vizito, o baldus ir grindis reikia uždengti tik kartą.",
  },
  "dazytojas.buto-dazymas": {
    q: "Kaip planuoti viso buto dažymą?",
    a: "Dalimis pagal kambarius, su džiūvimo langais. Gyventi galima etapais, bet tikėkitės kvapo — geriau vėdinti ir uždengti baldus.",
  },
  "dazytojas.tapetu-klijavimas": {
    q: "Kada tapetus klijuoti meistrui?",
    a: "Kai sienos nelygios, raštas sudėtingas arba bijote siūlių. Blogai suklijuoti tapetai greitai atsiklijuoja kampuose.",
  },
  "dazytojas.tapetu-nuemimas-dazymas": {
    q: "Ar visada reikia nuimti senus tapetus?",
    a: "Jei jie atšokę ar po jais drėgmė — taip. Kartais po nuėmimo atsiveria nelygumai, kuriuos reikia glaistyti prieš dažus.",
  },
  "meistras.duru-montavimas": {
    q: "Kada durų montavimui kviesti meistrą?",
    a: "Kai keičiate staktą, durys sunkios arba angos nelygios. Neteisingas montavimas vėliau braižo grindis ir neleidžia užsirakinti.",
  },
  "meistras.duru-remontas": {
    q: "Ar visada reikia naujų durų?",
    a: "Ne — dažnai užtenka vyrių, reguliavimo ar sandarinimo. Jei varčia iškrypusi, meistras pasakys, ar dar verta taisyti.",
  },
  "meistras.langu-reguliavimas": {
    q: "Kada langų reguliavimas taupo šildymą?",
    a: "Kai žiemą pučia iš po rėmo ar sunkiai užsidaro. Reguliavimas ir tarpinės dažnai pigesnės už šilumos nuostolius.",
  },
  "meistras.spynu-keitimas": {
    q: "Kada keisti spyną skubiai?",
    a: "Po raktų praradimo, įsilaužimo ar kai cilindras stringa. Jei naujos spynos neturite, užklausoje parašykite, kad ją atvežtų meistras.",
  },
  "meistras.tv-montavimas": {
    q: "Kodėl TV montavimui reikia meistro?",
    a: "Kad laikiklis būtų pritvirtintas prie tvirtos sienos ar karkaso, o ne vien prie gipso kartono. Blogai pritvirtintas televizorius gali nukristi.",
  },
  "meistras.lentynu-kabinimas": {
    q: "Kada kviesti meistrą keliems kabinimo darbams?",
    a: "Kai turite lentynas, karnizus ir veidrodžius — vienas vizitas pigesnis. Paruoškite taškų sąrašą iš anksto.",
  },
  "meistras.buitines-technikos-pajungimas": {
    q: "Kada meistras, o kada santechnikas / elektrikas?",
    a: "Paprastam skalbyklės ar indaplovės pajungimui dažnai užtenka meistro. Jei reikia naujos linijos ar skydelio — rinkitės specialistą.",
  },
  "valymas.iprastas-valymas": {
    q: "Kaip dažnai kviesti įprastą valymą?",
    a: "Daugeliui butų — kas 1–2 savaites. Jei yra gyvūnų ar vaikų, dažniau. Nurodykite plotą, kad parinktume trukmę.",
  },
  "valymas.generalinis-valymas": {
    q: "Kada reikia generalinio, ne įprasto valymo?",
    a: "Prieš šventes, po ilgo periodo be tvarkos arba kai reikia plauti orkaitę, spintelių viršų ir sunkiai prieinamas vietas.",
  },
  "valymas.valymas-po-remonto": {
    q: "Kada valyti po remonto?",
    a: "Kai visi dulkėti darbai baigti ir dulkės nusėdo, bet dar prieš įsikeliant. Statybinės dulkės grįžta — kartais reikia dviejų etapų.",
  },
  "valymas.langu-valymas": {
    q: "Kada geriausia plauti langus Vilniuje?",
    a: "Pavasarį po žiemos arba prieš parduodant būstą. Aukštesniuose aukštuose svarbu saugus priėjimas prie išorės.",
  },
  "valymas.minkstu-baldu-valymas": {
    q: "Kada sofai reikia cheminio valymo?",
    a: "Kai dėmės, kvapai ar gyvūnų plaukai nebeišeina įprastu valymu. Po ekstrakcijos kelias valandas nesėdėkite ant drėgno audinio.",
  },
  "valymas.kilimu-valymas": {
    q: "Ar kilimą geriau valyti vietoje ar išvežti?",
    a: "Mažesnius dažnai galima vietoje; didelius ar stipriai įsigėrusius — su išvežimu. Nuotrauka padeda įvertinti.",
  },
  "valymas.valymas-po-nuomininku": {
    q: "Ką apima valymas po nuomininkų?",
    a: "Gilesnį virtuvės, vonios ir langų valymą, kartais orkaitę ir šaldytuvą — kad butas būtų paruoštas nuotraukoms ar naujam gyventojui.",
  },
  "sodas.vejos-pjovimas": {
    q: "Kaip dažnai pjauti veją sezono metu?",
    a: "Paprastai kas 1–2 savaites, priklausomai nuo lietaus. Aukštą žolę po atostogų geriau pjauti dviem etapais.",
  },
  "sodas.medziu-genejimas-pjovimas": {
    q: "Kada medžių genėjimas yra saugumo klausimas?",
    a: "Kai šakos virš stogo, laidų ar gresia virsti. Aukštų medžių nepjaukite patys — tam reikia įrangos ir patirties.",
  },
  "sodas.apleisto-sklypo-tvarkymas": {
    q: "Nuo ko pradėti apleistą sklypą?",
    a: "Nuo nuotraukos ir prioritetų: žolė, krūmai, šiukšlės. Vienas vizitas dažnai tik „atveria“ plotą — tada planuojamas antras.",
  },
  "sodas.gyvatvoriu-karpymas": {
    q: "Kada kirpti gyvatvorę?",
    a: "Sezono metu pagal rūšį — dažniausiai pavasarį ir vasaros pabaigoje. Nurodykite norimą aukštį, kad forma būtų vienoda.",
  },
  "sodas.sniego-valymas": {
    q: "Kada kviesti sniego valymą?",
    a: "Iškart po snigimo, kol nesuspėjo apledėti. Rytais paklausa didelė — užklausą teikite kuo anksčiau.",
  },
  "sodas.vaismedziu-genejimas": {
    q: "Kodėl vaismedžius genėti specialiai?",
    a: "Nes nuo genėjimo laiko ir formos priklauso derlius. Obelys ir slyvos genimos skirtingai — nurodykite rūšį, jei žinote.",
  },
  "sodas.kelmu-frezavimas": {
    q: "Ar kelmą reikia frezuoti, ar užtenka nupjauti?",
    a: "Jei norite sodinti ar lygiuoti veją — frezavimas pašalina kelmą žemiau žemės. Vien nupjovimas palieka kliūtį ir atžalas.",
  },
};

export const faqQ3En: Record<string, { q: string; a: string }> = {
  "santechnikas.uzsikimusi-kanalizacija": {
    q: "When should I call a plumber for a clog?",
    a: "When water stands in the sink or bath, smells rise from the drain, or sewage backs up — especially if a cheap auger failed. Do not wait until you flood your flat or a neighbour’s.",
  },
  "santechnikas.teka-ciaupas": {
    q: "Can I leave a dripping tap for later?",
    a: "For a day or two, yes — but weeks of drips raise the bill and can stain the sink. If it drips constantly or the body feels warm, book sooner.",
  },
  "santechnikas.bega-vanduo-tualete": {
    q: "When is a running cistern urgent?",
    a: "When water runs non-stop or you hear it at night — that is hundreds of litres a week. The fix is often cheaper than the bill difference.",
  },
  "santechnikas.klozeto-keitimas": {
    q: "When replace a toilet instead of repairing?",
    a: "When the bowl is cracked, the soil connection will not seal, or the old fittings cannot be replaced. Have the new toilet on site before the visit.",
  },
  "santechnikas.boileris": {
    q: "When is a water-heater fault risky?",
    a: "When it leaks, makes loud noise, or there is no hot water for long. A leak can damage the ceiling below — do not delay.",
  },
  "santechnikas.radiatorius": {
    q: "When to call about a cold or leaking radiator?",
    a: "In heating season — when one radiator is cold while others are hot, or you see drips under a joint. Shut the valve on a leak and call.",
  },
  "santechnikas.skalbimo-masinos-pajungimas": {
    q: "Can I hook up a washing machine myself?",
    a: "Only if you are sure about the trap and stopcock. A wrong drain connection often ends in a flood — a pro pressure-checks on site.",
  },
  "elektrikas.nera-sroves": {
    q: "When should I stop flipping breakers?",
    a: "If the breaker trips the moment you reset it — stop. Repeated attempts can damage wiring. Describe the symptoms and call an electrician.",
  },
  "elektrikas.kistukinis-lizdas": {
    q: "Can a sparking socket wait?",
    a: "No — fire risk. Switch off that circuit at the board if you can, and call an electrician to replace the socket and check joints.",
  },
  "elektrikas.sviestuvas": {
    q: "When should a pro fit a light fixture?",
    a: "When the ceiling type is unclear, the fixture is heavy, or wiring must change. A bad fixing can fall.",
  },
  "elektrikas.jungiklis": {
    q: "When is switch replacement more complex?",
    a: "Two-way circuits, smart switches or aluminium wiring. An electrician avoids the “wrong lamp responds” problem.",
  },
  "elektrikas.saugikliai-skydelis": {
    q: "When is fuse-box work essential?",
    a: "Old fuse wire, frequent trips or warm contacts. This is a safety job, not a convenience upgrade.",
  },
  "elektrikas.nuotekio-rele": {
    q: "Why does the RCD trip and what next?",
    a: "Often bathroom moisture or a faulty appliance. Do not keep resetting endlessly — an electrician finds the leak and fits the right device.",
  },
  "elektrikas.buitines-technikos-pajungimas": {
    q: "When must an electrician connect appliances?",
    a: "When a dedicated circuit is needed (oven, hob) or you do not know the board capacity. Wrong rating damages both breaker and appliance.",
  },
  "baldininkas.ikea-komoda-stalas": {
    q: "When is an assembler worth it for IKEA?",
    a: "When you lack time or tools, or the pack has many parts. Assembly mistakes later cost more than one visit.",
  },
  "baldininkas.lova-sofa": {
    q: "Why assemble a bed or sofa with a pro?",
    a: "Frames are heavy and mechanisms break easily if assembled wrong. A pro also levels on uneven floors.",
  },
  "baldininkas.spinta-pax": {
    q: "When does a PAX wardrobe need a fitter?",
    a: "Wall fixing, sliding doors or uneven walls. A poorly fitted wardrobe drifts and scratches floors.",
  },
  "baldininkas.virtuves-montavimas": {
    q: "Can a kitchen be fitted without a plan?",
    a: "Better with a drawing or order sheet. Without dimensions you risk gaps and wrong appliance cut-outs.",
  },
  "baldininkas.isardymas-kraustymas": {
    q: "When dismantle furniture before a move?",
    a: "When pieces will not fit through doors or the lift, or you fear scratches. Labelled parts reassemble faster in the new home.",
  },
  "baldininkas.lentynu-kabinimas": {
    q: "Why not just two plugs for shelves?",
    a: "Plasterboard and concrete hold differently. Wrong plugs mean a fallen shelf. A pro matches fixings to the load.",
  },
  "baldininkas.baldu-remontas": {
    q: "When repair furniture instead of replacing?",
    a: "When hinges, runners or fronts fail but the carcass is sound. A photo helps know if parts are in stock.",
  },
  "dazytojas.sienu-perdazymas": {
    q: "When is a simple repaint enough?",
    a: "When walls are flat, crack-free and old paint sticks. Waves or stains mean filler first.",
  },
  "dazytojas.glaistymas-dazymas": {
    q: "Why does filling take longer than painting?",
    a: "Coats must dry and be sanded. Rushing leaves visible joints under paint — plan a few days.",
  },
  "dazytojas.lubu-dazymas": {
    q: "When is ceiling painting harder?",
    a: "Cracks, high rooms or glossy old paint. Then you need filler and safe access — not just a roller.",
  },
  "dazytojas.sienos-ir-lubos": {
    q: "Is painting walls and ceiling together worth it?",
    a: "Yes when refreshing a room before rent or sale — one visit, one set of dust sheets, fewer mess cycles.",
  },
  "dazytojas.buto-dazymas": {
    q: "How to plan whole-flat painting?",
    a: "Room by room with drying windows. You can live there in stages, but expect smell — ventilate and cover furniture.",
  },
  "dazytojas.tapetu-klijavimas": {
    q: "When should a pro hang wallpaper?",
    a: "Uneven walls, complex patterns or fear of open seams. Poor hanging peels at the corners quickly.",
  },
  "dazytojas.tapetu-nuemimas-dazymas": {
    q: "Do old wallpapers always need stripping?",
    a: "If they peel or hide damp — yes. Stripping often reveals uneven walls that need filler before paint.",
  },
  "meistras.duru-montavimas": {
    q: "When call a pro for door install?",
    a: "New frames, heavy leaves or out-of-square openings. Bad fitting scrapes floors and prevents locking.",
  },
  "meistras.duru-remontas": {
    q: "Do I always need new doors?",
    a: "Often hinges, adjustment or seals are enough. If the leaf is warped, the pro will say whether repair still pays.",
  },
  "meistras.langu-reguliavimas": {
    q: "When does window adjustment save heat?",
    a: "When winter draughts come under the frame or the sash will not close. Adjustment and gaskets beat heat loss.",
  },
  "meistras.spynu-keitimas": {
    q: "When is lock replacement urgent?",
    a: "After lost keys, a break-in or a sticking cylinder. If you do not have a new lock, say in the request that the pro should bring one.",
  },
  "meistras.tv-montavimas": {
    q: "Why use a pro for TV mounting?",
    a: "So the bracket hits solid wall or a stud, not only plasterboard. Bad fixing means a dropped screen.",
  },
  "meistras.lentynu-kabinimas": {
    q: "When bundle hanging jobs with a handyman?",
    a: "Shelves, rails and mirrors in one visit cost less. Prepare the list of points in advance.",
  },
  "meistras.buitines-technikos-pajungimas": {
    q: "Handyman or plumber/electrician?",
    a: "Simple washer or dishwasher hookup is often a handyman job. New circuits or board work need a specialist.",
  },
  "valymas.iprastas-valymas": {
    q: "How often for regular cleaning?",
    a: "For most flats every 1–2 weeks. Pets or kids may need more. Give the area so we size the visit.",
  },
  "valymas.generalinis-valymas": {
    q: "When is deep cleaning needed?",
    a: "Before holidays, after a long stretch without a thorough clean, or when the oven and cabinet tops must be washed.",
  },
  "valymas.valymas-po-remonto": {
    q: "When to clean after renovation?",
    a: "When dust has stopped falling dry, but before you move in. Construction dust returns — sometimes two stages.",
  },
  "valymas.langu-valymas": {
    q: "Best time for window cleaning in Vilnius?",
    a: "Spring after winter or before selling. Higher floors need safe outside access.",
  },
  "valymas.minkstu-baldu-valymas": {
    q: "When clean a sofa professionally?",
    a: "When stains, odours or pet hair will not come out with normal cleaning. After extraction, avoid sitting while damp.",
  },
  "valymas.kilimu-valymas": {
    q: "Clean carpets on site or collect?",
    a: "Smaller ones often on site; large or heavily soiled ones may need collection. A photo helps estimate.",
  },
  "valymas.valymas-po-nuomininku": {
    q: "What does a move-out clean cover?",
    a: "Deeper kitchen, bathroom and windows, sometimes oven and fridge — so the flat is ready for photos or a new tenant.",
  },
  "sodas.vejos-pjovimas": {
    q: "How often to mow in season?",
    a: "Usually every 1–2 weeks depending on rain. Tall holiday grass is better cut in two passes.",
  },
  "sodas.medziu-genejimas-pjovimas": {
    q: "When is tree work a safety issue?",
    a: "Branches over the roof, cables or a risk of falling. Tall trees are not DIY without support and gear.",
  },
  "sodas.apleisto-sklypo-tvarkymas": {
    q: "Where to start an overgrown plot?",
    a: "Photo and priorities: grass, shrubs, rubbish. One visit often only opens the space — then a second is planned.",
  },
  "sodas.gyvatvoriu-karpymas": {
    q: "When to trim hedges?",
    a: "In season by species — often spring and late summer. State the target height for an even shape.",
  },
  "sodas.sniego-valymas": {
    q: "When to book snow clearing?",
    a: "Right after snowfall, before it ices over. Morning demand is high — submit the request early.",
  },
  "sodas.vaismedziu-genejimas": {
    q: "Why prune fruit trees specially?",
    a: "Timing and shape affect yield. Apple and plum differ — name the species if you know it.",
  },
  "sodas.kelmu-frezavimas": {
    q: "Grind the stump or just cut it?",
    a: "If you want to replant or level the lawn — grinding takes the stump below grade. Cutting alone leaves a trip hazard and sprouts.",
  },
};

export const faqQ3Ru: Record<string, { q: string; a: string }> = {
  "santechnikas.uzsikimusi-kanalizacija": {
    q: "Когда вызывать сантехника при засоре?",
    a: "Когда вода стоит в раковине или ванне, пахнет из трапа или поднимается обратно — особенно если дешёвый трос не помог. Не ждите потопа у себя или у соседей.",
  },
  "santechnikas.teka-ciaupas": {
    q: "Можно ли отложить капающий кран?",
    a: "На день–два — да, но за недели растёт счёт и портится раковина. Если капает постоянно или корпус тёплый — вызывайте скорее.",
  },
  "santechnikas.bega-vanduo-tualete": {
    q: "Когда течь бачка срочная?",
    a: "Когда вода бежит без остановки или слышно ночью — это сотни литров в неделю. Ремонт часто дешевле разницы в счёте.",
  },
  "santechnikas.klozeto-keitimas": {
    q: "Когда менять унитаз, а не чинить?",
    a: "Когда треснул корпус, не держит выпуск или старую арматуру уже не заменить. Новый унитаз должен быть в квартире до визита.",
  },
  "santechnikas.boileris": {
    q: "Когда поломка бойлера опасна?",
    a: "Когда течёт, сильно шумит или долго нет горячей воды. Протечка может испортить потолок снизу — не откладывайте.",
  },
  "santechnikas.radiatorius": {
    q: "Когда звонить из‑за холодной или текущей батареи?",
    a: "В сезон — когда один радиатор холодный, а другие горячие, или видны капли под соединением. При течи сразу закройте вентиль.",
  },
  "santechnikas.skalbimo-masinos-pajungimas": {
    q: "Можно ли подключить стиралку самому?",
    a: "Только если уверены в сифоне и кране. Неверный слив часто кончается затоплением — мастер проверяет герметичность на месте.",
  },
  "elektrikas.nera-sroves": {
    q: "Когда не стоит снова включать автомат?",
    a: "Если выбивает сразу после включения — остановитесь. Повторы портят проводку. Опишите симптомы и вызовите электрика.",
  },
  "elektrikas.kistukinis-lizdas": {
    q: "Можно ли ждать с искрящей розеткой?",
    a: "Нет — риск пожара. Отключите линию в щитке, если можете, и вызывайте замену розетки и проверку соединений.",
  },
  "elektrikas.sviestuvas": {
    q: "Когда светильник должен ставить мастер?",
    a: "Когда неизвестен тип потолка, светильник тяжёлый или нужно менять проводку. Плохое крепление может упасть.",
  },
  "elektrikas.jungiklis": {
    q: "Когда замена выключателя сложнее?",
    a: "Проходные схемы, умные выключатели или алюминиевая проводка. Электрик избежит эффекта «включается не та лампа».",
  },
  "elektrikas.saugikliai-skydelis": {
    q: "Когда работы со щитком обязательны?",
    a: "Старые пробки, частые отключения или тёплые контакты. Это безопасность, а не «удобство».",
  },
  "elektrikas.nuotekio-rele": {
    q: "Почему выбивает УЗО и что делать?",
    a: "Часто из‑за влаги или неисправного прибора. Не включайте бесконечно — электрик найдёт утечку и подберёт устройство.",
  },
  "elektrikas.buitines-technikos-pajungimas": {
    q: "Когда технику должен подключать электрик?",
    a: "Когда нужна отдельная линия (духовка, варочная) или неизвестны возможности щитка. Неверная мощность портит автомат и прибор.",
  },
  "baldininkas.ikea-komoda-stalas": {
    q: "Когда стоит звать сборщика на IKEA?",
    a: "Когда нет времени или инструментов, или много деталей. Ошибки сборки потом дороже одного визита.",
  },
  "baldininkas.lova-sofa": {
    q: "Почему кровать или диван лучше собирать с мастером?",
    a: "Каркасы тяжёлые, механизмы легко сломать. Мастер также выровняет на неровном полу.",
  },
  "baldininkas.spinta-pax": {
    q: "Когда шкафу PAX нужен монтажник?",
    a: "Крепление к стене, раздвижные двери или кривые стены. Плохо собранный шкаф «ходит» и царапает пол.",
  },
  "baldininkas.virtuves-montavimas": {
    q: "Можно ли ставить кухню без проекта?",
    a: "Лучше с чертежом или листом заказа. Без размеров — щели и неверные вырезы под технику.",
  },
  "baldininkas.isardymas-kraustymas": {
    q: "Когда разбирать мебель перед переездом?",
    a: "Когда не проходит в двери или лифт, или боитесь царапин. С маркировкой потом быстрее собрать на новом месте.",
  },
  "baldininkas.lentynu-kabinimas": {
    q: "Почему полки — не «два дюбеля»?",
    a: "Гипсокартон и бетон держат по‑разному. Неверные крепления — упавшая полка. Мастер подберёт под нагрузку.",
  },
  "baldininkas.baldu-remontas": {
    q: "Когда ремонтировать мебель, а не менять?",
    a: "Когда петли, направляющие или фасад, а корпус целый. Фото поломки помогает понять, есть ли детали.",
  },
  "dazytojas.sienu-perdazymas": {
    q: "Когда хватает простой перекраски?",
    a: "Когда стены ровные, без трещин и старая краска держится. Волны или пятна — сначала шпаклёвка.",
  },
  "dazytojas.glaistymas-dazymas": {
    q: "Почему шпаклёвка дольше покраски?",
    a: "Слои должны высохнуть и быть отшлифованы. Спешка — видимые стыки под краской. Планируйте несколько дней.",
  },
  "dazytojas.lubu-dazymas": {
    q: "Когда покраска потолка сложнее?",
    a: "Трещины, высокие помещения или глянцевый старый слой. Нужны шпаклёвка и безопасный доступ, а не только валик.",
  },
  "dazytojas.sienos-ir-lubos": {
    q: "Стоит ли красить стены и потолок вместе?",
    a: "Да, при обновлении комнаты перед арендой или продажей — один визит, одна защита, меньше циклов пыли.",
  },
  "dazytojas.buto-dazymas": {
    q: "Как планировать покраску всей квартиры?",
    a: "По комнатам с окнами на сушку. Жить можно этапами, но будет запах — проветривайте и накрывайте мебель.",
  },
  "dazytojas.tapetu-klijavimas": {
    q: "Когда обои лучше клеить мастеру?",
    a: "Неровные стены, сложный рисунок или страх за швы. Плохо наклеенные обои быстро отходят по углам.",
  },
  "dazytojas.tapetu-nuemimas-dazymas": {
    q: "Всегда ли снимать старые обои?",
    a: "Если отходят или под ними сырость — да. После снятия часто открываются неровности под шпаклёвку.",
  },
  "meistras.duru-montavimas": {
    q: "Когда на установку дверей звать мастера?",
    a: "Новая коробка, тяжёлое полотно или кривой проём. Плохой монтаж потом трёт пол и не даёт закрыться.",
  },
  "meistras.duru-remontas": {
    q: "Всегда ли нужны новые двери?",
    a: "Часто хватает петель, регулировки или уплотнителей. Если полотно повело — мастер скажет, стоит ли чинить.",
  },
  "meistras.langu-reguliavimas": {
    q: "Когда регулировка окон экономит отопление?",
    a: "Когда зимой дует из‑под рамы или створка плохо закрывается. Регулировка и уплотнители дешевле теплопотерь.",
  },
  "meistras.spynu-keitimas": {
    q: "Когда срочно менять замок?",
    a: "После потери ключей, взлома или если цилиндр заедает. Если нового замка нет, напишите в заявке, чтобы его привёз мастер.",
  },
  "meistras.tv-montavimas": {
    q: "Зачем мастер для монтажа ТВ?",
    a: "Чтобы кронштейн попал в несущую стену или стойку, а не только в гипсокартон. Иначе экран может упасть.",
  },
  "meistras.lentynu-kabinimas": {
    q: "Когда объединять навеску у мастера на час?",
    a: "Полки, карнизы и зеркала за один визит дешевле. Подготовьте список точек заранее.",
  },
  "meistras.buitines-technikos-pajungimas": {
    q: "Мастер на час или сантехник/электрик?",
    a: "Простое подключение стиралки или посудомойки часто делает мастер. Новая линия или щиток — к специалисту.",
  },
  "valymas.iprastas-valymas": {
    q: "Как часто нужна обычная уборка?",
    a: "Большинству квартир — раз в 1–2 недели. С животными или детьми — чаще. Укажите площадь для расчёта времени.",
  },
  "valymas.generalinis-valymas": {
    q: "Когда нужна генеральная, а не обычная?",
    a: "Перед праздниками, после долгого перерыва или когда нужно мыть духовку, верх шкафов и труднодоступные места.",
  },
  "valymas.valymas-po-remonto": {
    q: "Когда убирать после ремонта?",
    a: "Когда пыль уже не сыплется сухо, но до заезда. Строительная пыль возвращается — иногда нужно два этапа.",
  },
  "valymas.langu-valymas": {
    q: "Когда лучше мыть окна в Вильнюсе?",
    a: "Весной после зимы или перед продажей жилья. На высоких этажах важен безопасный доступ снаружи.",
  },
  "valymas.minkstu-baldu-valymas": {
    q: "Когда делать химчистку дивана?",
    a: "Когда пятна, запахи или шерсть не уходят обычной уборкой. После экстракции несколько часов не садитесь на влажную ткань.",
  },
  "valymas.kilimu-valymas": {
    q: "Чистить ковёр на месте или с вывозом?",
    a: "Небольшие часто на месте; большие или сильно въевшиеся — с вывозом. Фото помогает оценить.",
  },
  "valymas.valymas-po-nuomininku": {
    q: "Что входит в уборку после арендаторов?",
    a: "Более глубокую кухню, ванную и окна, иногда духовку и холодильник — чтобы квартира была готова к фото или новому жильцу.",
  },
  "sodas.vejos-pjovimas": {
    q: "Как часто косить газон в сезон?",
    a: "Обычно раз в 1–2 недели в зависимости от дождей. Высокую траву после отпуска лучше косить в два прохода.",
  },
  "sodas.medziu-genejimas-pjovimas": {
    q: "Когда обрезка деревьев — вопрос безопасности?",
    a: "Ветки над крышей, проводами или риск падения. Высокие деревья — не самостоятельная работа без опоры и техники.",
  },
  "sodas.apleisto-sklypo-tvarkymas": {
    q: "С чего начать запущенный участок?",
    a: "С фото и приоритетов: трава, кусты, мусор. Один визит часто только «открывает» площадь — затем планируют второй.",
  },
  "sodas.gyvatvoriu-karpymas": {
    q: "Когда стричь живую изгородь?",
    a: "В сезон по виду — часто весной и в конце лета. Укажите желаемую высоту для ровной формы.",
  },
  "sodas.sniego-valymas": {
    q: "Когда заказывать уборку снега?",
    a: "Сразу после снегопада, пока не обледенело. Утром спрос высокий — подавайте заявку как можно раньше.",
  },
  "sodas.vaismedziu-genejimas": {
    q: "Почему плодовые деревья обрезают особо?",
    a: "От срока и формы зависит урожай. Яблоня и слива различаются — укажите вид, если знаете.",
  },
  "sodas.kelmu-frezavimas": {
    q: "Фрезеровать пень или просто спилить?",
    a: "Если хотите сажать или ровнять газон — фрезерование убирает пень ниже уровня земли. Спил оставляет препятствие и поросль.",
  },
};

export const whatWeDoFocusLt: Record<string, string> = {
  "santechnikas.uzsikimusi-kanalizacija": "Pravalome sifoną ar stovą spirale / plovimo įranga ir patikriname nutekėjimą",
  "santechnikas.teka-ciaupas": "Pakeičiame tarpinę ar kasetę, o jei reikia — visą maišytuvą",
  "santechnikas.bega-vanduo-tualete": "Sutvarkome bakelio armatūrą, plūdę ar sandariklį be nereikalingo keitimo",
  "santechnikas.klozeto-keitimas": "Išmontuojame seną klozetą, sumontuojame naują ir patikriname sandarumą",
  "santechnikas.boileris": "Diagnozuojame kaitinimą / nuotėkį ir keičiame elementą, anodą ar visą boilerį",
  "santechnikas.radiatorius": "Nuoriname, sureguliuojame ar pakeičiame ventilius ir patikriname jungtis",
  "santechnikas.skalbimo-masinos-pajungimas": "Pajungiame vandens įvadą, nuotekas ir išlyginame korpusą",
  "elektrikas.nera-sroves": "Surandame trumpąjį jungimą ar gedimą skydelyje / linijoje multimetru",
  "elektrikas.kistukinis-lizdas": "Saugiai pakeičiame kibirkščiuojantį ar atsilaisvinusį lizdą",
  "elektrikas.sviestuvas": "Tvirtiname šviestuvą pagal lubų tipą ir teisingai sujungiame laidus",
  "elektrikas.jungiklis": "Keičiame jungiklį pagal schemą (įskaitant dviejų krypčių)",
  "elektrikas.saugikliai-skydelis": "Tvarkome automatus, žymėjimą ir perkrautas linijas skydelyje",
  "elektrikas.nuotekio-rele": "Parenkame ir įrengiame tinkamo jautrumo RCD skydelyje",
  "elektrikas.buitines-technikos-pajungimas": "Patikriname galią ir pajungiame orkaitę, kaitlentę ar kitą techniką",
  "baldininkas.ikea-komoda-stalas": "Surenkame komodą ar stalą pagal instrukciją ir išlyginame kojeles",
  "baldininkas.lova-sofa": "Surenkame lovos ar sofos rėmą ir mechanizmus be įbrėžimų",
  "baldininkas.spinta-pax": "Sumontuojame PAX tipo spintą, išlyginame ir tvirtiname prie sienos",
  "baldininkas.virtuves-montavimas": "Montuojame virtuvės korpusus, stalviršį ir deriname su pajungimais",
  "baldininkas.isardymas-kraustymas": "Išardome baldus, paženklindami detales saugiam kraustymui",
  "baldininkas.lentynu-kabinimas": "Pakabiname lentynas su kaiščiais pagal sienos tipą ir apkrovą",
  "baldininkas.baldu-remontas": "Sureguliuojame vyrius, bėgelius ar pataisome fasadus",
  "dazytojas.sienu-perdazymas": "Paruošiame ir perdažome sienas vienodu sluoksniu",
  "dazytojas.glaistymas-dazymas": "Glaistome, šlifuojame ir dažome iki lygaus paviršiaus",
  "dazytojas.lubu-dazymas": "Dažome lubas be dryžių, su tinkamu pasiekimu",
  "dazytojas.sienos-ir-lubos": "Dažome kambario sienas ir lubas suderintais etapais",
  "dazytojas.buto-dazymas": "Planuojame ir dažome kelis kambarius su džiūvimo langais",
  "dazytojas.tapetu-klijavimas": "Klijuojame tapetus lygiais siūlėmis pagal medžiagą",
  "dazytojas.tapetu-nuemimas-dazymas": "Nuimame senus tapetus, paruošiame sienas ir perdažome",
  "meistras.duru-montavimas": "Sumontuojame duris su stakta, vyriais ir sandariu slenksčiu",
  "meistras.duru-remontas": "Sureguliuojame ar pataisome stringančias / pralaidžias duris",
  "meistras.langu-reguliavimas": "Sureguliuojame langus ir tarpines nuo skersvėjų",
  "meistras.spynu-keitimas": "Pakeičiame spyną ar cilindrą pagal durų storį",
  "meistras.tv-montavimas": "Pakabiname TV su tinkamu laikikliu ir tvarkingais laidais",
  "meistras.lentynu-kabinimas": "Pakabiname lentynas, karnizus ar veidrodžius pagal sąrašą",
  "meistras.buitines-technikos-pajungimas": "Pajungiame skalbyklę, indaplovę ar džiovyklę vieno vizito metu",
  "valymas.iprastas-valymas": "Atliekame įprastą grindų, dulkių, vonios ir virtuvės valymą",
  "valymas.generalinis-valymas": "Giluminis valymas: spintelių viršūs, už baldų, sunkiai prieinamos vietos",
  "valymas.valymas-po-remonto": "Pašaliname statybines dulkes nuo langų, radiatorių ir kampų",
  "valymas.langu-valymas": "Išvalome langus iš vidaus ir, jei saugu, išorės",
  "valymas.minkstu-baldu-valymas": "Cheminame sofas / fotelius ekstrakcija nuo dėmių ir kvapų",
  "valymas.kilimu-valymas": "Išvalome kilimus vietoje ar su išvežimu pagal dydį",
  "valymas.valymas-po-nuomininku": "Paruošiame butą po nuomininkų: virtuvė, vonia, langai",
  "sodas.vejos-pjovimas": "Nupjauname veją ir surenkame žolę, jei susitarta",
  "sodas.medziu-genejimas-pjovimas": "Genime ar nupjauname medžius saugiai prie pastato / laidų",
  "sodas.apleisto-sklypo-tvarkymas": "Išvalome apleistą sklypą: žolę, krūmus ir šiukšles",
  "sodas.gyvatvoriu-karpymas": "Apkarpome gyvatvorę pagal norimą aukštį ir formą",
  "sodas.sniego-valymas": "Nuvalome takus ir įvažiavimą, prireikus barstome",
  "sodas.vaismedziu-genejimas": "Genime vaismedžius derliui ir vainiko oro cirkuliacijai",
  "sodas.kelmu-frezavimas": "Nufrezuojame kelmą žemiau žemės lygio naujam sodinimui",
};

export const whatWeDoFocusEn: Record<string, string> = {
  "santechnikas.uzsikimusi-kanalizacija": "Clear the trap or stack with an auger / jetting and confirm free flow",
  "santechnikas.teka-ciaupas": "Replace the washer or cartridge — or the whole mixer if parts are obsolete",
  "santechnikas.bega-vanduo-tualete": "Fix the cistern float, seal or flush mechanism without unnecessary replacement",
  "santechnikas.klozeto-keitimas": "Remove the old toilet, fit the new one and leak-test the connection",
  "santechnikas.boileris": "Diagnose heating/leaks and replace the element, anode or the whole unit",
  "santechnikas.radiatorius": "Bleed, balance or replace valves and check joints for leaks",
  "santechnikas.skalbimo-masinos-pajungimas": "Connect inlet, drain and level the cabinet correctly",
  "elektrikas.nera-sroves": "Trace the short or fault at the board / line with a multimeter",
  "elektrikas.kistukinis-lizdas": "Safely replace a sparking or loose socket",
  "elektrikas.sviestuvas": "Mount the fixture for the ceiling type and wire it correctly",
  "elektrikas.jungiklis": "Replace the switch to the right diagram, including two-way setups",
  "elektrikas.saugikliai-skydelis": "Sort breakers, labelling and overloaded circuits in the consumer unit",
  "elektrikas.nuotekio-rele": "Select and install an RCD with the right sensitivity",
  "elektrikas.buitines-technikos-pajungimas": "Check load and connect an oven, hob or other appliance",
  "baldininkas.ikea-komoda-stalas": "Assemble the chest or table to the instructions and level the feet",
  "baldininkas.lova-sofa": "Assemble the bed or sofa frame and mechanisms without scratches",
  "baldininkas.spinta-pax": "Fit a PAX-style wardrobe, align it and fix it to the wall",
  "baldininkas.virtuves-montavimas": "Install kitchen carcasses and worktop, coordinating connections",
  "baldininkas.isardymas-kraustymas": "Dismantle furniture with labelled parts for a safe move",
  "baldininkas.lentynu-kabinimas": "Hang shelves with plugs matched to wall type and load",
  "baldininkas.baldu-remontas": "Adjust hinges, runners or repair fronts",
  "dazytojas.sienu-perdazymas": "Prep and repaint walls in an even coat",
  "dazytojas.glaistymas-dazymas": "Fill, sand and paint to a smooth finish",
  "dazytojas.lubu-dazymas": "Paint ceilings without streaks, with proper reach",
  "dazytojas.sienos-ir-lubos": "Paint room walls and ceiling in coordinated stages",
  "dazytojas.buto-dazymas": "Plan and paint multiple rooms with drying windows",
  "dazytojas.tapetu-klijavimas": "Hang wallpaper with clean seams for the material",
  "dazytojas.tapetu-nuemimas-dazymas": "Strip old wallpaper, prep walls and repaint",
  "meistras.duru-montavimas": "Fit doors with frame, hinges and a sealed threshold",
  "meistras.duru-remontas": "Adjust or repair sticking or draughty doors",
  "meistras.langu-reguliavimas": "Adjust windows and gaskets against draughts",
  "meistras.spynu-keitimas": "Replace the lock or cylinder for the door thickness",
  "meistras.tv-montavimas": "Mount the TV with the right bracket and tidy cables",
  "meistras.lentynu-kabinimas": "Hang shelves, rails or mirrors from your list in one visit",
  "meistras.buitines-technikos-pajungimas": "Hook up a washer, dishwasher or dryer in one visit",
  "valymas.iprastas-valymas": "Do a regular clean of floors, dust, bathroom and kitchen",
  "valymas.generalinis-valymas": "Deep-clean tops of cabinets, behind furniture and hard-to-reach spots",
  "valymas.valymas-po-remonto": "Remove construction dust from windows, radiators and corners",
  "valymas.langu-valymas": "Clean windows inside and, where safe, outside",
  "valymas.minkstu-baldu-valymas": "Extraction-clean sofas/armchairs for stains and odours",
  "valymas.kilimu-valymas": "Clean carpets on site or with collection by size",
  "valymas.valymas-po-nuomininku": "Ready the flat after tenants: kitchen, bathroom, windows",
  "sodas.vejos-pjovimas": "Mow the lawn and collect clippings if agreed",
  "sodas.medziu-genejimas-pjovimas": "Prune or fell trees safely near the building / cables",
  "sodas.apleisto-sklypo-tvarkymas": "Clear an overgrown plot: grass, shrubs and rubbish",
  "sodas.gyvatvoriu-karpymas": "Trim the hedge to the height and shape you want",
  "sodas.sniego-valymas": "Clear paths and driveways, salt/sand if needed",
  "sodas.vaismedziu-genejimas": "Prune fruit trees for yield and air flow in the crown",
  "sodas.kelmu-frezavimas": "Grind the stump below grade for replanting",
};

export const whatWeDoFocusRu: Record<string, string> = {
  "santechnikas.uzsikimusi-kanalizacija": "Прочищаем сифон или стояк тросом / гидродинамикой и проверяем сток",
  "santechnikas.teka-ciaupas": "Меняем прокладку или картридж — при необходимости весь смеситель",
  "santechnikas.bega-vanduo-tualete": "Чиним арматуру бачка, поплавок или уплотнение без лишней замены",
  "santechnikas.klozeto-keitimas": "Демонтируем старый унитаз, ставим новый и проверяем герметичность",
  "santechnikas.boileris": "Диагностируем нагрев / течь и меняем ТЭН, анод или весь бойлер",
  "santechnikas.radiatorius": "Спускаем воздух, регулируем или меняем вентили и проверяем соединения",
  "santechnikas.skalbimo-masinos-pajungimas": "Подключаем воду, слив и выставляем корпус по уровню",
  "elektrikas.nera-sroves": "Находим короткое замыкание или неисправность в щитке / линии мультиметром",
  "elektrikas.kistukinis-lizdas": "Безопасно меняем искрящую или разболтанную розетку",
  "elektrikas.sviestuvas": "Крепим светильник под тип потолка и правильно соединяем провода",
  "elektrikas.jungiklis": "Меняем выключатель по схеме, включая проходные",
  "elektrikas.saugikliai-skydelis": "Приводим в порядок автоматы, маркировку и перегруженные линии",
  "elektrikas.nuotekio-rele": "Подбираем и ставим УЗО нужной чувствительности",
  "elektrikas.buitines-technikos-pajungimas": "Проверяем мощность и подключаем духовку, варочную или другую технику",
  "baldininkas.ikea-komoda-stalas": "Собираем комод или стол по инструкции и выравниваем ножки",
  "baldininkas.lova-sofa": "Собираем каркас кровати или дивана и механизмы без царапин",
  "baldininkas.spinta-pax": "Монтируем шкаф типа PAX, выравниваем и крепим к стене",
  "baldininkas.virtuves-montavimas": "Ставим кухонные корпуса и столешницу, согласуя подключения",
  "baldininkas.isardymas-kraustymas": "Разбираем мебель с маркировкой деталей для переезда",
  "baldininkas.lentynu-kabinimas": "Вешаем полки дюбелями под тип стены и нагрузку",
  "baldininkas.baldu-remontas": "Регулируем петли, направляющие или чиним фасады",
  "dazytojas.sienu-perdazymas": "Готовим и перекрашиваем стены ровным слоем",
  "dazytojas.glaistymas-dazymas": "Шпаклюем, шлифуем и красим до ровной поверхности",
  "dazytojas.lubu-dazymas": "Красим потолки без полос, с нужным доступом",
  "dazytojas.sienos-ir-lubos": "Красим стены и потолок комнаты согласованными этапами",
  "dazytojas.buto-dazymas": "Планируем и красим несколько комнат с окнами на сушку",
  "dazytojas.tapetu-klijavimas": "Клеим обои ровными швами под материал",
  "dazytojas.tapetu-nuemimas-dazymas": "Снимаем старые обои, готовим стены и перекрашиваем",
  "meistras.duru-montavimas": "Ставим двери с коробкой, петлями и герметичным порогом",
  "meistras.duru-remontas": "Регулируем или чиним заедающие / продуваемые двери",
  "meistras.langu-reguliavimas": "Регулируем окна и уплотнители от сквозняков",
  "meistras.spynu-keitimas": "Меняем замок или цилиндр под толщину двери",
  "meistras.tv-montavimas": "Вешаем ТВ подходящим кронштейном и аккуратно укладываем кабели",
  "meistras.lentynu-kabinimas": "Вешаем полки, карнизы или зеркала по списку за один визит",
  "meistras.buitines-technikos-pajungimas": "Подключаем стиралку, посудомойку или сушилку за один визит",
  "valymas.iprastas-valymas": "Делаем обычную уборку полов, пыли, ванной и кухни",
  "valymas.generalinis-valymas": "Глубокая уборка: верх шкафов, за мебелью, труднодоступные места",
  "valymas.valymas-po-remonto": "Убираем строительную пыль с окон, батарей и углов",
  "valymas.langu-valymas": "Моем окна изнутри и, где безопасно, снаружи",
  "valymas.minkstu-baldu-valymas": "Химчистим диваны / кресла экстракцией от пятен и запахов",
  "valymas.kilimu-valymas": "Чистим ковры на месте или с вывозом по размеру",
  "valymas.valymas-po-nuomininku": "Готовим квартиру после арендаторов: кухня, ванная, окна",
  "sodas.vejos-pjovimas": "Косим газон и собираем траву, если договорились",
  "sodas.medziu-genejimas-pjovimas": "Обрезаем или спиливаем деревья безопасно у дома / проводов",
  "sodas.apleisto-sklypo-tvarkymas": "Чистим запущенный участок: траву, кусты и мусор",
  "sodas.gyvatvoriu-karpymas": "Стрижём живую изгородь под нужную высоту и форму",
  "sodas.sniego-valymas": "Чистим дорожки и въезд, при необходимости посыпаем",
  "sodas.vaismedziu-genejimas": "Обрезаем плодовые деревья для урожая и воздуха в кроне",
  "sodas.kelmu-frezavimas": "Фрезеруем пень ниже уровня земли под новую посадку",
};
