/** Hand-authored EN/RU strings for problem SEO pages (no API). */

export type LocaleCopy = {
  problemBlurbs: Record<string, string>;
  categoryExtras: Record<
    string,
    { callout: string; pricing: string; prepare: string }
  >;
  categoryNoun: Record<string, string>;
  problemPage: Record<string, string>;
  servicesHub: Record<string, string>;
  metaProblem: Record<string, string>;
  metaServicesHub: Record<string, string>;
  headerServices: string;
  servicePageSections: Record<string, string>;
  fromPrice: (n: number) => string;
  priceRange: (from: number, to: number) => string;
  durationAbout: (text: string) => string;
  hours: string;
  /** Locale decimal separator for half-hour durations (0.5 / 0,5). */
  num: (n: number) => string;
  days: string;
  titleSuffix: string;
  introPrice: (price: string) => string;
  introDuration: (duration: string) => string;
  introCta: string;
  metaDescription: (label: string, price: string | null) => string;
  metaTitle: (label: string, price: string | null) => string;
  faq: {
    /** `job` is a ready lowercase noun phrase — do not re-case it. */
    q1: (job: string) => string;
    a1: (price: string | null, job: string) => string;
    q2: string;
    a2: (duration: string | null, label: string, job: string) => string;
    q4: (job: string) => string;
    a4: (job: string) => string;
  };
};

export const en: LocaleCopy = {
  categoryNoun: {
    santechnikas: "a plumber",
    elektrikas: "an electrician",
    baldininkas: "a furniture assembler",
    dazytojas: "a painter",
    meistras: "a handyman",
    valymas: "a cleaning crew",
    sodas: "a garden specialist",
  },
  fromPrice: (n) => `from €${n}`,
  priceRange: (from, to) => `€${from}–${to}`,
  durationAbout: (text) => `about ${text}`,
  hours: "h",
  num: (n) => String(n),
  days: "days",
  titleSuffix: " in Vilnius",
  introPrice: (price) =>
    ` Indicative price in Vilnius: ${price} for labour (excl. materials).`,
  introDuration: (duration) => ` Typical duration: ${duration.replace(/\.$/, "")}.`,
  introCta: " Request a pro on Atvažiuoja.lt — pick a time window and we will confirm who is coming.",
  metaTitle: (label, price) =>
    price
      ? `${label} in Vilnius${label.includes("–") ? "," : " –"} price ${price}`
      : `${label} in Vilnius`,
  metaDescription: (label, price) =>
    price
      ? `${label} in Vilnius: labour ${price}, materials extra. Request online and we find a pro and confirm when they arrive.`
      : `${label} in Vilnius. Request online and we find a pro and confirm when they arrive during working hours.`,
  faq: {
    q1: (job) => `How much does ${job} cost in Vilnius?`,
    a1: (price, job) =>
      price
        ? `For ${job} in Vilnius, the indicative labour price is ${price}. Materials and parts are billed separately. The pro confirms the final amount after seeing the job on site.`
        : `The price for ${job} depends on the scope. Describe the job in the request — we will estimate it, and the pro will confirm the final amount on site.`,
    q2: "How long does it take?",
    a2: (duration, label, job) =>
      duration
        ? `${label} usually takes ${duration.replace(/\.$/, "")}. In the request you pick a time window during working hours (7:00–18:00), not an exact minute — that helps us find an available pro faster.`
        : `Duration for ${job} depends on the situation. In the request you pick a time window during working hours (7:00–18:00), and the pro will give a clearer estimate on site.`,
    q4: (job) => `Who can I book for ${job} in Vilnius?`,
    a4: (job) =>
      `You can book ${job} in Vilnius through Atvažiuoja.lt. You send the request online in English, Lithuanian or Russian and pick a time window; we find the professional and confirm by SMS and email who is coming and when. Sending a request is free, and you pay the professional directly for the work.`,
  },
  problemPage: {
    breadcrumbHome: "Home",
    breadcrumbLabel: "Breadcrumb",
    priceLabel: "Indicative price",
    durationLabel: "Duration",
    priceDisclaimer:
      "This is an indicative Vilnius market range for labour only, excluding materials. The final price is confirmed by the pro on site.",
    whatWeDoTitle: "What we do",
    faqTitle: "Frequently asked questions",
    needHelpTitle: "Need a pro?",
    needHelpText:
      "The request takes a few minutes. The job is already selected — you just need time and contacts.",
    cta: "Request a pro",
    relatedTitle: "Similar jobs",
  },
  servicesHub: {
    title: "Services in Vilnius",
    intro:
      "Pick a trade — you will see common jobs, indicative prices, and can request a pro in Vilnius.",
    breadcrumbHome: "Home",
    breadcrumbLabel: "Breadcrumb",
  },
  metaProblem: {
    description:
      "{title}. Submit a request online — we will find a pro in Vilnius and tell you when they arrive.",
    notFoundTitle: "Job not found",
    notFoundDescription: "This job was not found.",
  },
  metaServicesHub: {
    title: "Services in Vilnius",
    description:
      "Plumber, electrician, furniture assembly, painter, handyman, cleaning and garden services in Vilnius — prices, duration and online requests.",
  },
  headerServices: "Services",
  servicePageSections: {
    calloutTitle: "Call-out in Vilnius",
    pricingTitle: "How pricing works",
    prepareTitle: "How to prepare before the visit",
  },
  categoryExtras: {
    santechnikas: {
      callout:
        "You book a plumber in Vilnius online: in the request you pick a time window (7:00–18:00), not an exact minute — that helps us find an available pro faster. If water is running continuously or backing up from the drain, mark it as urgent.",
      pricing:
        "The prices in the table are labour only, excluding taps, hoses and other parts. The pro confirms the final amount after inspecting on site. If you have several small jobs, put them in one request — one visit is cheaper.",
      prepare:
        "Before the visit, clear access to the sink, trap or area where the fault is. If possible, shut off the water. A photo and short description in the request help the pro bring the right parts the first time.",
    },
    elektrikas: {
      callout:
        "You book an electrician in Vilnius online and pick a time window during working hours. If power is out or a socket is sparking, do not keep resetting the panel — submit a request and describe the symptoms.",
      pricing:
        "Prices are for labour. Materials (sockets, breakers, cable) are billed separately unless you agree otherwise. More complex fuse-box work is priced on site after inspection.",
      prepare:
        "Clear access to the consumer unit and the fault location. If you know which breaker trips, write it down. Keep children and pets away while the pro works with live circuits.",
    },
    baldininkas: {
      callout:
        "You can book a furniture assembler in Vilnius for assembly, installation or dismantling when moving. You choose the time window in the request, and we notify you once a pro confirms the visit.",
      pricing:
        "Price depends on furniture size and complexity. The table shows labour ranges excluding parts and carrying. Kitchens and large wardrobes are quoted individually from the plan.",
      prepare:
        "Keep flat-pack boxes in the room where assembly will happen. Clear floor space. If parts are missing, check before the visit so the pro does not arrive for nothing.",
    },
    dazytojas: {
      callout:
        "Painting jobs are planned in advance because layers need drying time. Submit a request a few days ahead; small urgent rooms can sometimes be fitted sooner.",
      pricing:
        "Prices are labour only, excluding paint and filler. You can buy materials yourself from the pro’s list. Area and wall condition change the final amount the most.",
      prepare:
        "Move or push furniture aside and take down curtains. Ensure ventilation. If painting before you move in, leave clear access to water and power.",
    },
    meistras: {
      callout:
        "A handyman call-out in Vilnius works well for several small jobs in one visit. Prepare the list in advance — that saves both time and money.",
      pricing:
        "Small jobs start from the indicative prices in the table. Materials (locks, brackets) are separate. Several jobs in one request are often cheaper than multiple visits.",
      prepare:
        "You do not need tools — the pro brings their own. Have materials ready if you bought them, and show every spot that needs fixing.",
    },
    valymas: {
      callout:
        "You choose the time for a cleaning visit in Vilnius in the request. For post-renovation or handover cleaning, book a few days ahead.",
      pricing:
        "Price depends on floor area and cleaning type. Standard products are usually included. Special jobs (e.g. after renovation) are assessed from the request description.",
      prepare:
        "Clear floors of clutter and ensure access to the flat (key or entrance code). If you have allergies to cleaning products, mention that in the request.",
    },
    sodas: {
      callout:
        "Garden work in Vilnius is seasonal: spring and autumn queues are longer. For snow clearing, submit a request as early as possible after snowfall.",
      pricing:
        "Price depends on area, grass height or tree size. Waste removal is often billed separately — mark it in the request if you need it.",
      prepare:
        "Ensure access for equipment and mark the plot boundaries. A before photo helps estimate duration and price more accurately.",
    },
  },
  problemBlurbs: {
    "santechnikas.uzsikimusi-kanalizacija":
      "Most often the kitchen or bathroom trap is blocked; less often the stack between flats. If water will not drain or rises back up, do not wait: the sooner it is cleared, the lower the risk of flooding neighbours. In the request say where it is blocked and add a photo — the pro will know whether an auger is enough or jetting equipment is needed.",
    "santechnikas.teka-ciaupas":
      "A dripping mixer wastes tens of litres a month and stains the sink. The usual cause is a worn washer or cartridge; replacement takes about an hour. If the tap is old and spare parts are hard to find, replacing the whole mixer is often cheaper.",
    "santechnikas.bega-vanduo-tualete":
      "A continuously running cistern is audible at night and raises the water bill. The float, seal or flush button mechanism usually fails. Pros often fix it without replacing the cistern; if the fittings are beyond repair they replace them with a new set.",
    "santechnikas.klozeto-keitimas":
      "Toilet replacement in Vilnius usually takes a few hours: remove the old one, check the outlet, fit the new toilet and test for leaks. Before booking, make sure the new toilet is already in the flat — that avoids a second visit. A photo of the soil pipe helps judge whether adapters are needed.",
    "santechnikas.boileris":
      "Water-heater faults often start with weak heating, noise or leaks. Sometimes a heating element or anode is enough; sometimes the whole unit must go. Write the brand, age and symptoms in the request; the pro will bring common parts or propose a replacement straight away.",
    "santechnikas.radiatorius":
      "A cold radiator in season usually means air in the system, a stuck valve or poor balancing. The pro will bleed it, check joints and replace the valve if needed. If it leaks from under the radiator, shut the valve quickly and call before floors are damaged.",
    "santechnikas.skalbimo-masinos-pajungimas":
      "Hookup covers the water inlet, drain and a levelled cabinet. A wrong trap connection later causes smells or flooding. Have space next to water and drainage; if longer hoses or a tap are needed, the pro can bring parts.",
    "elektrikas.nera-sroves":
      "When power is out in the whole flat or part of it, check the consumer unit first — but if the breaker trips immediately, stop resetting. An electrician with a multimeter finds a short or burned line faster than trial-and-error. Describe what happened before the fault.",
    "elektrikas.kistukinis-lizdas":
      "A sparking, loose or warm socket is a replace-now signal, not a wait-and-see. Swapping is quick, but old aluminium wiring needs careful joints. If you are changing several sockets, put them in one request — cheaper than multiple visits.",
    "elektrikas.sviestuvas":
      "Fitting a light includes safe ceiling fixing and correct live/neutral connections. Heavier fixtures need anchors or a cross-brace. Add a photo of the ceiling type (concrete, plasterboard) and fixture weight — the pro will bring the right fixings.",
    "elektrikas.jungiklis":
      "Switch replacement is one of the quickest electrical jobs, but two-way or smart switches need the right wiring. If the wrong lamp responds after a change, that is a wiring error, not a “bad” switch. Say how many points control the light.",
    "elektrikas.saugikliai-skydelis":
      "Fuse-box work is a safety job: old fuse wire, overloaded circuits or messy joints raise fire risk. The pro assesses load, replaces breakers and tidies labelling. Knowing whether you have earthing helps before the visit.",
    "elektrikas.nuotekio-rele":
      "An RCD protects against shock when current leaks to earth. It often trips due to bathroom moisture or a faulty appliance. Fitting or replacing one needs space in the board and the right sensitivity — not a DIY add-on.",
    "elektrikas.buitines-technikos-pajungimas":
      "Ovens, hobs and dishwashers often need a dedicated circuit and the right rating. The pro checks whether the existing install can take the load and connects to manufacturer rules. Have the wattage ready — it changes price and duration.",
    "baldininkas.ikea-komoda-stalas":
      "Chests and tables go together faster when the pack is complete and the floor is clear. The usual mistake is tightening everything too early so doors sit crooked. The assembler follows the instructions and levels the feet on uneven floors.",
    "baldininkas.lova-sofa":
      "Bed and sofa frames are heavy and mechanisms are sensitive to wrong assembly. Storage boxes or lift mechanisms add time. Give the model and whether it is already in the bedroom — carrying between floors is billed separately.",
    "baldininkas.spinta-pax":
      "PAX-style wardrobes depend on width, door type and whether wall fixing is needed. Uneven walls and ceilings often need extra aligning. In the request state the number of sections and whether doors slide or hinge.",
    "baldininkas.virtuves-montavimas":
      "Kitchen install is a multi-day job: carcasses, worktop, appliances, sealing. Dimensions must match the plan. Add a drawing or order sheet; say whether water, drainage or appliances need connecting.",
    "baldininkas.isardymas-kraustymas":
      "Before a move, furniture should be dismantled with parts labelled so nothing scratches. The pro dismantles, bags hardware and can help carry if needed. Say whether there is a lift and how many floors — that changes duration.",
    "baldininkas.lentynu-kabinimas":
      "Shelf load capacity depends on wall type: concrete, brick and plasterboard need different plugs. The pro brings a hammer drill and level. Say what you will store — books and crockery need stronger fixings.",
    "baldininkas.baldu-remontas":
      "Hinge adjustment, front repairs or runner replacement is often cheaper than new furniture. Add a photo of the fault and the brand if you know it. Sometimes parts must be ordered — then a second visit is arranged.",
    "dazytojas.sienu-perdazymas":
      "Repainting sound walls is the quickest painting job. Choose the colour and cover floors and furniture. In the request give the area in square metres and whether walls are already primed — that sets the number of coats.",
    "dazytojas.glaistymas-dazymas":
      "Filling and sanding take longer than the paint itself, but that decides the finish. There will be dust — plan before move-in or isolate the room. Say whether you need full or local filling.",
    "dazytojas.lubu-dazymas":
      "Ceiling painting needs reach and care against drips. Cracked ceilings need filling first. Give room size and ceiling height — taller rooms need scaffolding or longer poles.",
    "dazytojas.sienos-ir-lubos":
      "When walls and ceilings are painted together, work is staged so colours do not mix. It is the popular “room refresh” before letting or selling. Add the room area and preferred colours.",
    "dazytojas.buto-dazymas":
      "Whole-flat painting is planned over several days: prep, primer, coats, drying. You can live there in stages, but expect dust and smell. Give the number of rooms and whether furniture moving help is needed.",
    "dazytojas.tapetu-klijavimas":
      "Wallpaper hanging needs a flat base and precise seams. Non-woven papers go up faster than paper-backed. Have the rolls on site with spare; the painter will advise on adhesive for the material.",
    "dazytojas.tapetu-nuemimas-dazymas":
      "Stripping old wallpaper can reveal uneven walls that need filling before paint. It takes longer than a simple repaint. A photo of the current wall helps judge how easily the paper comes off.",
    "meistras.duru-montavimas":
      "Door install includes plumbing the frame, hinge adjustment and a sealed threshold. Poorly fitted doors later scrape floors or will not lock. Have the doors on site; say whether you are replacing old ones or fitting into a new opening.",
    "meistras.duru-remontas":
      "Loose, scraping or draughty doors are often fixed by adjustment or hinge replacement without buying new doors. A warped leaf sometimes needs the frame reset. Describe the symptom and whether the door is external or internal.",
    "meistras.langu-reguliavimas":
      "Window opening problems in winter mean draughts and higher heating bills. Adjustment and gasket replacement often restore the seal. Give the number of windows and whether they are PVC or timber.",
    "meistras.spynu-keitimas":
      "Lock replacement is a quick security job after lost keys or a break-in. The pro matches the lock to the door thickness. If you are changing a cylinder, have the new model or ask the pro to bring a standard one.",
    "meistras.tv-montavimas":
      "TV wall mounting needs the right bracket and tidy cable routing. Plasterboard needs special anchors or fixing into the studs. Give the screen size in inches and the wall type.",
    "meistras.lentynu-kabinimas":
      "A handyman will hang shelves, curtain rails or mirrors level and suited to the wall. Bundle every point into one request — one visit is cheaper. Add photos of the spots you want fitted.",
    "meistras.buitines-technikos-pajungimas":
      "Small appliance hookup (washer, dishwasher, dryer) is often combined with other home jobs. If the electrical or plumbing line must be reworked, pick the right specialist. Describe exactly what needs connecting.",
    "valymas.iprastas-valymas":
      "Regular cleaning covers floors, dust, bathroom and kitchen. Duration depends on area and clutter. Give the square metres and whether you have pets — that changes product choice.",
    "valymas.generalinis-valymas":
      "Deep cleaning reaches harder spots: behind furniture, tops of cabinets, window frames. It is booked before holidays or after a long stretch without a thorough clean. Say whether the oven and fridge interiors should be washed.",
    "valymas.valymas-po-remonto":
      "After renovation, dust returns even after the first wash, so cleaning is done in stages. Windows, radiators and corners take longer. Say if construction dust is still falling dry — waiting a day can help.",
    "valymas.langu-valymas":
      "Window cleaning in Vilnius is popular in spring and before selling a home. Higher floors or balcony glass need safe access. Give the number of windows and whether inside and outside are required.",
    "valymas.minkstu-baldu-valymas":
      "Sofas and armchairs are cleaned by extraction: stains and odours are lifted. Drying takes several hours — plan not to sit immediately. Give the number of pieces and stain type if you know it.",
    "valymas.kilimu-valymas":
      "Carpet cleaning can be on site or with collection depending on size. Pet and coffee stains need different treatment. Add a photo and approximate area.",
    "valymas.valymas-po-nuomininku":
      "After tenants leave you need a deeper clean: kitchen, bathroom, windows, sometimes the oven. The goal is a flat ready for a new resident or listing photos. Give the area and whether the fridge should be washed out.",
    "sodas.vejos-pjovimas":
      "Lawn mowing in Vilnius in season is booked regularly or after holiday when grass has grown. Tall grass takes longer and may need two passes. Give the plot area and whether clippings should be collected.",
    "sodas.medziu-genejimas-pjovimas":
      "Tree pruning and felling is safety work, especially near the house or cables. Tall trees need support and proper technique. Give approximate height and whether the tree is dying or interfering with the building.",
    "sodas.apleisto-sklypo-tvarkymas":
      "Clearing an overgrown plot covers tall grass, shrubs and rubbish. It can take a full day. Add a before photo — that helps size the equipment and whether waste removal is needed.",
    "sodas.gyvatvoriu-karpymas":
      "Hedge shape and height are set by seasonal cutting. Dense thuja needs stronger tools. Give the length in metres and the desired height after trimming.",
    "sodas.sniego-valymas":
      "After snowfall, paths and driveways ice over quickly if snow is not cleared. Submit early — same-morning demand is high. Say whether salting or sanding is needed.",
    "sodas.vaismedziu-genejimas":
      "Fruit-tree pruning improves yield and air flow in the crown. Timing depends on species and season. Give the number of trees and species if you know them — apple is pruned differently from plum.",
    "sodas.kelmu-frezavimas":
      "Stump grinding removes the stump below ground so the spot can be replanted. Size and root type change duration. Add a photo and approximate diameter.",
  },
};

export const ru: LocaleCopy = {
  categoryNoun: {
    santechnikas: "сантехника",
    elektrikas: "электрика",
    baldininkas: "сборщика мебели",
    dazytojas: "маляра",
    meistras: "мастера на час",
    valymas: "клининговую бригаду",
    sodas: "садового мастера",
  },
  fromPrice: (n) => `от ${n} €`,
  priceRange: (from, to) => `${from}–${to} €`,
  durationAbout: (text) => `около ${text}`,
  hours: "ч",
  num: (n) => String(n).replace(".", ","),
  days: "дн.",
  titleSuffix: " в Вильнюсе",
  introPrice: (price) =>
    ` Ориентир в Вильнюсе: ${price} за работу (без материалов).`,
  introDuration: (duration) => ` Обычно: ${duration.replace(/\.$/, "")}.`,
  introCta:
    " Оставьте заявку на Atvažiuoja.lt — выберите окно времени, мы подтвердим мастера.",
  metaTitle: (label, price) =>
    price
      ? `${label} в Вильнюсе${label.includes("–") ? "," : " –"} цена ${price}`
      : `${label} в Вильнюсе`,
  metaDescription: (label, price) =>
    price
      ? `${label} в Вильнюсе: работа ${price}, материалы отдельно. Заявка онлайн — найдём мастера и сообщим о приезде.`
      : `${label} в Вильнюсе. Заявка онлайн — найдём мастера и сообщим о приезде в рабочие часы.`,
  faq: {
    q1: (job) => `Сколько стоит ${job} в Вильнюсе?`,
    a1: (price, job) =>
      price
        ? `Для «${job}» в Вильнюсе ориентир за работу — ${price}. Материалы и детали считаются отдельно. Точную сумму мастер подтверждает после осмотра на месте.`
        : `Цена на «${job}» зависит от объёма. Опишите работу в заявке — оценим индивидуально, а итоговую сумму мастер подтвердит на месте.`,
    q2: "Сколько займёт по времени?",
    a2: (duration, label, job) =>
      duration
        ? `«${label}» обычно занимает ${duration.replace(/\.$/, "")}. В заявке вы выбираете окно времени в рабочие часы (7:00–18:00), а не точную минуту — так быстрее найти свободного мастера.`
        : `Длительность для «${job}» зависит от ситуации. В заявке вы выбираете окно времени в рабочие часы (7:00–18:00), а мастер на месте скажет точнее.`,
    q4: (job) => `Где в Вильнюсе заказать услугу «${job}»?`,
    a4: (job) =>
      `Услугу «${job}» в Вильнюсе можно заказать через Atvažiuoja.lt. Заявку вы оставляете онлайн на русском, литовском или английском языке и выбираете окно времени, а мы находим мастера и сообщаем по SMS и электронной почте, кто и когда приедет. Заявка бесплатна, а за работу вы платите мастеру напрямую.`,
  },
  problemPage: {
    breadcrumbHome: "Главная",
    breadcrumbLabel: "Навигация",
    priceLabel: "Ориентировочная цена",
    durationLabel: "Длительность",
    priceDisclaimer:
      "Указанная сумма — ориентир вильнюсского рынка только за работу, без материалов. Итоговую цену мастер подтверждает на месте.",
    whatWeDoTitle: "Что делаем",
    faqTitle: "Частые вопросы",
    needHelpTitle: "Нужен мастер?",
    needHelpText:
      "Заявка займёт несколько минут. Работа уже отмечена — останутся время и контакты.",
    cta: "Вызвать мастера",
    relatedTitle: "Похожие работы",
  },
  servicesHub: {
    title: "Услуги в Вильнюсе",
    intro:
      "Выберите направление — увидите частые работы, ориентировочные цены и сможете оставить заявку мастеру в Вильнюсе.",
    breadcrumbHome: "Главная",
    breadcrumbLabel: "Навигация",
  },
  metaProblem: {
    description:
      "{title}. Оставьте заявку онлайн — найдём мастера в Вильнюсе и сообщим, когда приедет.",
    notFoundTitle: "Работа не найдена",
    notFoundDescription: "Такая работа не найдена.",
  },
  metaServicesHub: {
    title: "Услуги в Вильнюсе",
    description:
      "Сантехник, электрик, сборка мебели, маляр, мастер на час, уборка и садовые работы в Вильнюсе — цены, сроки и заявка онлайн.",
  },
  headerServices: "Услуги",
  servicePageSections: {
    calloutTitle: "Выезд в Вильнюсе",
    pricingTitle: "Как считается цена",
    prepareTitle: "Что подготовить до приезда",
  },
  categoryExtras: {
    santechnikas: {
      callout:
        "Сантехника в Вильнюсе вы вызываете онлайн: в заявке выбираете окно времени (7:00–18:00), а не точную минуту — так быстрее найти свободного мастера. Если вода течёт без остановки или поднимается из канализации, отметьте срочность.",
      pricing:
        "Цены в таблице — только за работу, без смесителей, шлангов и других деталей. Итоговую сумму мастер подтверждает после осмотра. Если есть несколько мелких дел — объедините в одну заявку: один выезд дешевле.",
      prepare:
        "Перед приездом освободите доступ к раковине, сифону или месту поломки. По возможности перекройте воду. Фото и короткое описание в заявке помогают мастеру сразу взять нужные детали.",
    },
    elektrikas: {
      callout:
        "Электрика в Вильнюсе вы вызываете онлайн и выбираете окно времени в рабочие часы. Если пропал свет или искрит розетка — не переключайте автоматы снова и снова; оставьте заявку и опишите симптомы.",
      pricing:
        "Цены указаны за работу. Материалы (розетки, автоматы, кабель) считаются отдельно, если не договоритесь иначе. Сложные работы по щитку оценивают на месте после осмотра.",
      prepare:
        "Подготовьте доступ к щитку и месту неисправности. Если знаете, какой автомат выбивает — запишите. Детям и животным безопаснее держаться в стороне, пока мастер работает под напряжением.",
    },
    baldininkas: {
      callout:
        "Сборщика мебели в Вильнюсе можно вызвать на сборку, монтаж или разборку при переезде. Окно времени выбираете в заявке, а когда мастер подтвердит визит, вы получите уведомление.",
      pricing:
        "Цена зависит от размера и сложности мебели. В таблице — рамки за работу без деталей и переноски. Кухни и большие шкафы считают индивидуально по проекту.",
      prepare:
        "Держите упаковки в той комнате, где будет сборка. Освободите место на полу. Если не хватает деталей — проверьте до визита, чтобы мастер не ехал зря.",
    },
    dazytojas: {
      callout:
        "Малярные работы планируют заранее: слоям нужно высохнуть. Заявку лучше оставить за несколько дней; срочные небольшие комнаты иногда удаётся вставить раньше.",
      pricing:
        "Цены — за работу без краски и шпаклёвки. Материалы можно купить самим по списку мастера. Площадь и состояние стен сильнее всего влияют на итог.",
      prepare:
        "Вынесите или сдвиньте мебель, снимите шторы. Обеспечьте проветривание. Если красите до заезда — оставьте свободный доступ к воде и электричеству.",
    },
    meistras: {
      callout:
        "Выезд мастера на час в Вильнюсе удобен для нескольких мелких дел за один визит. Соберите список заранее — так сэкономите и время, и деньги.",
      pricing:
        "Мелкие работы начинаются от ориентира в таблице. Материалы (замки, крепёж) — отдельно. Несколько дел в одной заявке часто дешевле нескольких выездов.",
      prepare:
        "Инструменты не нужны — мастер привозит свои. Держите купленные материалы под рукой и покажите все места, которые нужно починить.",
    },
    valymas: {
      callout:
        "Время уборки в Вильнюсе вы выбираете в заявке. Уборку после ремонта или перед сдачей жилья лучше заказывать за несколько дней.",
      pricing:
        "Цена зависит от площади и типа уборки. Стандартные средства обычно включены. Особые заказы (например, после ремонта) оценивают по описанию в заявке.",
      prepare:
        "Уберите мелочи с пола и обеспечьте доступ в квартиру (ключ или код подъезда). Если есть аллергия на средства — напишите в заявке.",
    },
    sodas: {
      callout:
        "Садовые работы в Вильнюсе сезонны: весной и осенью очереди длиннее. На уборку снега заявку оставляйте как можно раньше после снегопада.",
      pricing:
        "Цена зависит от площади, высоты травы или размера деревьев. Вывоз отходов часто считают отдельно — отметьте в заявке, если он нужен.",
      prepare:
        "Обеспечьте подъезд техники и отметьте границы участка. Фото «до» помогает точнее оценить срок и цену.",
    },
  },
  problemBlurbs: {
    "santechnikas.uzsikimusi-kanalizacija":
      "Чаще всего засоряется сифон кухни или ванной, реже — стояк между квартирами. Если вода совсем не уходит или поднимается обратно, не ждите: чем раньше прочистят, тем меньше риск залить соседей. В заявке укажите место засора и добавьте фото — мастер поймёт, хватит ли троса или нужна промывка.",
    "santechnikas.teka-ciaupas":
      "Капающий смеситель за месяц сливает десятки литров и портит раковину. Обычно виновата прокладка или картридж; замена занимает около часа. Если кран старый и запчасти редкие, часто дешевле сразу заменить весь смеситель.",
    "santechnikas.bega-vanduo-tualete":
      "Постоянно текущий бачок слышен ночью и поднимает счёт за воду. Чаще всего ломается поплавок, уплотнение или механизм кнопки. Мастер нередко чинит без замены бачка; если арматура не подлежит ремонту — заменит её новым комплектом.",
    "santechnikas.klozeto-keitimas":
      "Замена унитаза в Вильнюсе обычно занимает несколько часов: демонтаж, проверка выпуска, установка и проверка герметичности. Перед вызовом убедитесь, что новый унитаз уже в квартире — так избежите второго визита. Фото выпуска помогает понять, нужны ли переходники.",
    "santechnikas.boileris":
      "Неисправности бойлера часто начинаются со слабого нагрева, шума или течи. Иногда хватает ТЭНа или анода, иногда — всего прибора. В заявке напишите марку, возраст и симптомы; мастер возьмёт типовые детали или сразу предложит замену.",
    "santechnikas.radiatorius":
      "Холодный радиатор в сезон чаще всего значит воздух в системе, заклинивший вентиль или плохую балансировку. Мастер стравит воздух, проверит соединения и при необходимости заменит вентиль. Если течёт из-под радиатора — срочно перекройте вентиль и вызывайте, пока не пострадали полы.",
    "santechnikas.skalbimo-masinos-pajungimas":
      "Подключение включает воду, слив и выравнивание корпуса. Неверный сифон потом даёт запахи или потопы. Нужно место у воды и канализации; если нужны длинные шланги или кран — мастер может привезти детали.",
    "elektrikas.nera-sroves":
      "Если пропал свет во всей квартире или части комнат, сначала проверьте щиток — но если автомат выбивает сразу, не повторяйте попытки. Электрик с мультиметром находит короткое замыкание или перегоревшую линию быстрее перебора. Опишите, что было до поломки.",
    "elektrikas.kistukinis-lizdas":
      "Искрящая, болтающаяся или тёплая розетка — сигнал менять, а не «подождать». Замена быстрая, но старый алюминий требует аккуратных соединений. Если меняете несколько розеток — объедините в одну заявку: дешевле нескольких выездов.",
    "elektrikas.sviestuvas":
      "Монтаж светильника — это надёжное крепление к потолку и правильное соединение фазы/нуля. Для тяжёлых светильников нужны анкеры или поперечная опора. Добавьте фото типа потолка (бетон, гипсокартон) и вес — мастер приедет с нужным крепежом.",
    "elektrikas.jungiklis":
      "Замена выключателя — одна из быстрых электроработ, но проходные или умные схемы требуют правильной разводки. Если после замены реагирует «не та» лампа — это ошибка проводов, а не «плохой» выключатель. Укажите, сколько точек управляют светом.",
    "elektrikas.saugikliai-skydelis":
      "Работы по щитку — про безопасность: старые пробки, перегруженные линии или хаотичные соединения повышают риск пожара. Мастер оценит нагрузку, заменит автоматы и наведёт маркировку. Перед визитом полезно знать, есть ли заземление.",
    "elektrikas.nuotekio-rele":
      "УЗО защищает от удара при утечке тока на землю. Часто выбивает из‑за влаги в ванной или неисправного прибора. Установка или замена требуют места в щитке и правильного номинала — это не самодельная «приставка».",
    "elektrikas.buitines-technikos-pajungimas":
      "Духовка, варочная панель или посудомойка часто требуют отдельной линии и нужной мощности. Мастер проверит, выдержит ли сеть нагрузку, и подключит по требованиям производителя. Укажите мощность в ваттах — от этого зависят цена и срок.",
    "baldininkas.ikea-komoda-stalas":
      "Комоды и столы собираются быстрее, когда комплектация полная и место расчищено. Частая ошибка — затянуть всё «до конца» слишком рано, и двери стоят криво. Мастер соберёт по инструкции и выровняет ножки на неровном полу.",
    "baldininkas.lova-sofa":
      "Рамы кроватей и диванов тяжёлые, а механизмы чувствительны к неправильной сборке. Ящик для белья или подъёмный механизм добавляют время. Укажите модель и принесена ли мебель в спальню — перенос между этажами считают отдельно.",
    "baldininkas.spinta-pax":
      "Монтаж шкафов типа PAX зависит от ширины, типа дверей и необходимости крепления к стене. Кривые стены и потолки часто требуют дополнительного выравнивания. В заявке напишите число секций и тип дверей — раздвижные или распашные.",
    "baldininkas.virtuves-montavimas":
      "Монтаж кухни — работа на несколько дней: корпуса, столешница, техника, герметизация. Важно, чтобы размеры совпали с проектом. Приложите чертёж или лист заказа; напишите, нужно ли подключать воду, канализацию или технику.",
    "baldininkas.isardymas-kraustymas":
      "Перед переездом мебель лучше разобрать с маркировкой деталей, чтобы ничего не поцарапать. Мастер разберёт, сложит фурнитуру в пакеты и при необходимости поможет снести. Укажите, есть ли лифт и сколько этажей — это меняет срок.",
    "baldininkas.lentynu-kabinimas":
      "Нагрузка полок зависит от стены: бетон, кирпич и гипсокартон требуют разных дюбелей. Мастер приедет с перфоратором и уровнем. Напишите, что будете хранить — книги и посуда требуют более надёжного крепления.",
    "baldininkas.baldu-remontas":
      "Регулировка петель, ремонт фасадов или замена направляющих часто дешевле новой мебели. Добавьте фото поломки и марку, если знаете. Иногда детали нужно заказать — тогда согласуют второй визит.",
    "dazytojas.sienu-perdazymas":
      "Перекраска стен в хорошем состоянии — самая быстрая малярная работа. Важно выбрать цвет и закрыть полы с мебелью. В заявке укажите площадь в квадратах и загрунтованы ли стены — от этого зависит число слоёв.",
    "dazytojas.glaistymas-dazymas":
      "Шпаклёвка и шлифовка занимают больше времени, чем сама краска, но от них зависит вид. Пыли будет много — планируйте до заезда или изолируйте комнату. Укажите, нужна полная или локальная шпаклёвка.",
    "dazytojas.lubu-dazymas":
      "Покраска потолка требует высоты и аккуратности от потёков. Если есть трещины — сначала шпаклёвка. Укажите размер комнаты и высоту потолка — для высоких помещений нужны подмости или длинные штанги.",
    "dazytojas.sienos-ir-lubos":
      "Когда красят и стены, и потолок, работу ведут этапами, чтобы цвета не смешивались. Это популярный вариант обновления комнаты перед арендой или продажей. Добавьте площадь и желаемые цвета.",
    "dazytojas.buto-dazymas":
      "Покраска всей квартиры планируется на несколько дней: подготовка, грунт, слои, сушка. Жить можно поэтапно, но пыль и запах будут. Укажите число комнат и нужна ли помощь с перестановкой мебели.",
    "dazytojas.tapetu-klijavimas":
      "Поклейка обоев требует ровного основания и точных стыков. Флизелин монтируется быстрее бумажных. Держите рулоны на месте с запасом; мастер подскажет клей под материал.",
    "dazytojas.tapetu-nuemimas-dazymas":
      "Снятие старых обоев может открыть неровные стены — тогда нужна шпаклёвка перед покраской. Работа дольше простой перекраски. Фото текущей стены помогает оценить, как легко сходят обои.",
    "meistras.duru-montavimas":
      "Установка дверей включает выравнивание коробки, регулировку петель и герметичный порог. Плохо поставленные двери потом царапают пол или не запираются. Держите двери на месте; укажите, меняете старые или ставите в новый проём.",
    "meistras.duru-remontas":
      "Шаткие, трущиеся или неплотные двери часто чинят регулировкой или заменой петель без покупки новых. Если полотно кривое — иногда нужно переставить коробку. Опишите симптом и тип двери — входная или межкомнатная.",
    "meistras.langu-reguliavimas":
      "Проблемы с открыванием окон зимой дают сквозняк и больший счёт за отопление. Регулировка и замена уплотнителей часто возвращают герметичность. Укажите число окон и материал — пластик или дерево.",
    "meistras.spynu-keitimas":
      "Замена замка — быстрая работа по безопасности после потери ключей или взлома. Мастер подберёт замок под толщину двери. Если меняете цилиндр — имейте новую модель или попросите мастера привезти типовую.",
    "meistras.tv-montavimas":
      "Монтаж ТВ на стену требует правильного кронштейна и аккуратной укладки кабелей. Для гипсокартона нужны спецанкеры или крепление в каркас. Укажите диагональ в дюймах и тип стены.",
    "meistras.lentynu-kabinimas":
      "Мастер на час повесит полки, карнизы или зеркала по уровню и под тип стены. Соберите все точки в одну заявку — один выезд дешевле. Добавьте фото мест монтажа.",
    "meistras.buitines-technikos-pajungimas":
      "Подключение мелкой техники (стиралка, посудомойка, сушилка) часто совмещают с другими домашними делами. Если нужна переделка электрики или сантехники — лучше профильный мастер. Опишите, что именно нужно подключить.",
    "valymas.iprastas-valymas":
      "Обычная уборка подходит для регулярного порядка: полы, пыль, ванная и кухня. Срок зависит от площади и беспорядка. Укажите квадратуру и есть ли питомцы — это меняет выбор средств.",
    "valymas.generalinis-valymas":
      "Генеральная уборка охватывает труднодоступные места: за мебелью, верх шкафов, рамы окон. Заказывают перед праздниками или после долгого перерыва. Напишите, нужно ли мыть духовку и холодильник внутри.",
    "valymas.valymas-po-remonto":
      "После ремонта пыль возвращается даже после первой мойки, поэтому убирают этапами. Окна, радиаторы и углы требуют больше времени. Укажите, сыпется ли ещё «сухая» строительная пыль — иногда лучше подождать день.",
    "valymas.langu-valymas":
      "Мытьё окон в Вильнюсе популярно весной и перед продажей жилья. Для высоких этажей и балконов нужен безопасный доступ. Укажите число окон и нужна ли наружная сторона.",
    "valymas.minkstu-baldu-valymas":
      "Диваны и кресла чистят экстракцией: убирают пятна и запахи. Сушка занимает несколько часов — не садитесь сразу. Укажите число предметов и тип пятен, если знаете.",
    "valymas.kilimu-valymas":
      "Чистка ковров может быть на месте или с вывозом — зависит от размера. Пятна от питомцев и кофе требуют разной обработки. Добавьте фото и примерную площадь.",
    "valymas.valymas-po-nuomininku":
      "После арендаторов нужна более глубокая уборка: кухня, ванная, окна, иногда духовка. Цель — квартира к новому жильцу или фото для объявления. Укажите площадь и нужно ли вымыть холодильник.",
    "sodas.vejos-pjovimas":
      "Стрижку газона в Вильнюсе в сезон заказывают регулярно или после отпуска, когда трава выросла. Высокая трава дольше и может потребовать двух проходов. Укажите площадь участка и нужно ли собрать скос.",
    "sodas.medziu-genejimas-pjovimas":
      "Обрезка и спил деревьев — работа по безопасности, особенно у дома или проводов. Высоким деревьям нужна опора и правильная техника. Укажите примерную высоту и мешает ли дерево зданию или засыхает.",
    "sodas.apleisto-sklypo-tvarkymas":
      "Уборка запущенного участка включает высокую траву, кусты и мусор. Работа может занять весь день. Добавьте фото «до» — так оценим технику и нужен ли вывоз отходов.",
    "sodas.gyvatvoriu-karpymas":
      "Форму и высоту изгороди задают сезонной стрижкой. Для густой туи нужна более мощная техника. Укажите длину в метрах и желаемую высоту после стрижки.",
    "sodas.sniego-valymas":
      "После снегопада дорожки и подъезды быстро обледеневают, если снег не убрать. Заявку лучше подать рано — утром спрос высокий. Напишите, нужно ли посыпать соль или песок.",
    "sodas.vaismedziu-genejimas":
      "Обрезка плодовых улучшает урожай и продуваемость кроны. Срок зависит от вида и сезона. Укажите число деревьев и породу, если знаете — яблоню режут иначе, чем сливу.",
    "sodas.kelmu-frezavimas":
      "Фрезерование пня убирает его ниже уровня земли, чтобы место можно было озеленить. Размер и тип корней меняют срок. Добавьте фото и примерный диаметр.",
  },
};
