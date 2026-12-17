/**
 * Longer guide sections for the job pages Search Console shows demand for
 * (2026-12: window and door adjustment, washing machine hookup).
 * Lithuanian only. Keys: `${categoryId}.${problemId}`.
 */
export type GuideSection = { heading: string; paragraphs: string[] };

export const problemGuidesLt: Record<string, GuideSection[]> = {
  "meistras.langu-reguliavimas": [
    {
      heading: "Kada kviesti langų meistrą",
      paragraphs: [
        "Langų meistro dažniausiai prireikia, kai pro tarpines pučia, rankena sukasi sunkiai, varčia nusvirusi ir kliūva už rėmo arba langas nebeužsidaro iki galo. Žiemą tai išduoda šąlantys kampai ir rasojantis stiklas prie rėmo.",
        "Dažniausiai kaltas ne pats langas, o išsiderinusi furnitūra ir sukietėjusios tarpinės. Tokį langų taisymą meistras atlieka vietoje per vieną vizitą, be naujų langų pirkimo.",
      ],
    },
    {
      heading: "Langų reguliavimas žiema–vasara",
      paragraphs: [
        "Daugumos plastikinių langų furnitūroje yra prispaudimo ekscentrikai. Juos pasukus keičiasi, kaip stipriai varčia prispaudžiama prie rėmo: žiemos padėtyje stipriau, kad nepūstų, vasaros padėtyje silpniau, kad tarpinės mažiau dėvėtųsi.",
        "Perjungti verta du kartus per metus — rudenį ir pavasarį. Ta pačia proga meistras sutepa furnitūrą ir patikrina tarpines. Ne visi langai turi žiemos ir vasaros režimą: senesnių ar pigesnių modelių prispaudimas reguliuojamas kitaip, tai meistras pasako apžiūrėjęs.",
      ],
    },
    {
      heading: "Ką apima langų remontas",
      paragraphs: [
        "Į plastikinių, medinių ir aliuminio langų remontą paprastai įeina varčios pakėlimas ir išlyginimas, prispaudimo reguliavimas, tarpinių keitimas, rankenų keitimas, furnitūros valymas ir tepimas, užstrigusio lango atidarymas.",
        "Stiklo paketo keitimas ar naujų langų montavimas yra didesnis darbas ir vertinamas atskirai — aprašykite jį užklausoje, įvertinsime individualiai.",
      ],
    },
    {
      heading: "Ką parašyti užklausoje",
      paragraphs: [
        "Nurodykite, kiek langų reikia sutvarkyti, ar jie plastikiniai, mediniai ar aliuminio, ir kas tiksliai negerai: pučia, neužsidaro, stringa rankena. Viena nuotrauka padeda meistrui pasiimti tinkamas tarpines ir dalis iš karto.",
      ],
    },
  ],
  "meistras.duru-remontas": [
    {
      heading: "Kada kviesti durų meistrą",
      paragraphs: [
        "Durų meistro verta kviesti, kai durys brėžia grindis ar staktą, neužsidaro arba atsidaro pačios, kliba rankena, stringa spyna arba pro lauko duris pučia. Kuo ilgiau laukiate, tuo labiau dėvisi vyriai ir staktos kraštas.",
      ],
    },
    {
      heading: "Lauko ir šarvuotų durų reguliavimas",
      paragraphs: [
        "Lauko durų vyriai paprastai reguliuojami aukštyn–žemyn, į šonus ir prispaudimo kryptimi. Sureguliavus durys vėl lengvai užsidaro, o tarpinė priglunda per visą perimetrą.",
        "Jei pučia ir po reguliavimo, meistras pakeičia tarpines arba slenksčio sandariklį. Lauko durų reguliavimą patogu atlikti prieš šildymo sezoną.",
      ],
    },
    {
      heading: "Vidaus durų remontas",
      paragraphs: [
        "Vidaus durims dažniausiai reikia priveržti ar pakeisti vyrius, pakoreguoti varčios padėtį, pakeisti rankeną ar spynos mechanizmą, sutvirtinti staktą. Jei varčia išbrinkusi nuo drėgmės, meistras pasako, ar užteks ją paobliuoti, ar verta keisti.",
      ],
    },
    {
      heading: "Ką parašyti užklausoje",
      paragraphs: [
        "Parašykite, ar durys lauko, ar vidaus, iš ko jos pagamintos ir koks simptomas. Pridėkite vyrių ir tos vietos, kur durys kliūva, nuotrauką.",
      ],
    },
  ],
  "santechnikas.skalbimo-masinos-pajungimas": [
    {
      heading: "Ką apima skalbimo mašinos pajungimas",
      paragraphs: [
        "Meistras išima transportavimo varžtus, prijungia vandens žarną prie čiaupo, o nuotekų žarną — prie sifono ar kanalizacijos atvado tinkamame aukštyje, išlygina mašiną pagal gulsčiuką ir paleidžia bandomąjį ciklą, kad patikrintų sandarumą.",
      ],
    },
    {
      heading: "Nuo ko priklauso pajungimo kaina",
      paragraphs: [
        "Pigiausia, kai vietoje jau yra atskiras čiaupas ir sifonas su atvadu skalbimo mašinai. Kaina didėja, jei čiaupą ar atvadą reikia įrengti, reikia ilgesnių žarnų, mašina įmontuojama į baldus arba reikia išmontuoti ir išnešti senąją.",
      ],
    },
    {
      heading: "Ką paruošti prieš meistro atvykimą",
      paragraphs: [
        "Mašina turi būti atvežta ir pastatyta netoli pajungimo vietos. Reikalinga įžeminta rozetė šalia — ilgintuvo skalbimo mašinai naudoti nerekomenduojama. Užklausoje pridėkite vietos nuotrauką: matysime, ar yra čiaupas ir kur jungti nuotekas.",
      ],
    },
  ],
  // Added 2026-12 with the new window, locksmith and appliance pages. Rates
  // quoted here are the ones recorded next to the catalog price bands.
  "meistras.langu-remontas": [
    {
      heading: "Dažniausi plastikinių langų gedimai",
      paragraphs: [
        "Langų meistrai Vilniuje dažniausiai taiso keturis dalykus: lūžusias ar prasisukančias rankenas, nusvirusias varčias, kurios brėžia rėmą, sugedusias viršutines žirkles, dėl kurių langas nebesilaiko atverstas, ir užstrigusią furnitūrą, kai rankena nebepasisuka iki galo.",
        "Beveik visi šie gedimai sutvarkomi vietoje per vieną vizitą. Rankena pakeičiama per kelias minutes, o varčia pakeliama reguliavimo varžtais ties vyriais. Keisti visą langą prireikia retai — tik kai įskilęs rėmas arba nebegaminama to modelio furnitūra.",
      ],
    },
    {
      heading: "Nuo ko priklauso langų remonto kaina",
      paragraphs: [
        "Vilniaus meistrų skelbimuose vieno lango reguliavimas kainuoja apie 5–10 €, valandinis remonto įkainis — 10–15 €, o už atvykimą dažnai imamas atskiras apie 15 € mokestis. Todėl vieno lango taisymas kainuoja panašiai kaip dviejų ar trijų: apsimoka sutvarkyti visus stringančius langus per vieną vizitą.",
        "Dalys skaičiuojamos atskirai. Paprasta rankena kainuoja kelis eurus, o žirklės ar kampinė pavara — daugiau, ir jas reikia parinkti pagal furnitūros gamintoją (Roto, Maco, Siegenia ir kt.). Pavadinimas būna įspaustas ant metalinės juostos varčios šone — jo nuotrauka meistrui labai padeda.",
      ],
    },
    {
      heading: "Remontas, reguliavimas ar tarpinių keitimas?",
      paragraphs: [
        "Jei langas tiesiog sunkiau užsidaro arba pro jį pučia, dažniausiai užtenka langų reguliavimo ir furnitūros sutepimo. Jei tarpinės sukietėjusios ir suskilinėjusios, reikalingas langų tarpinių keitimas. Remonto reikia tada, kai kuri nors dalis sulūžo: rankena, žirklės, vyris ar užraktas.",
        "Nežinote, kuris atvejis jūsų? Aprašykite simptomus užklausoje — meistras atvyks pasiruošęs visiems trims darbams.",
      ],
    },
  ],
  "meistras.langu-tarpiniu-keitimas": [
    {
      heading: "Kada keisti langų tarpines",
      paragraphs: [
        "Plastikinių langų tarpinės tarnauja apie 8–10 metų. Saulė, šaltis ir dulkės jas išdžiovina: guma sukietėja, suplokštėja ir sutrūkinėja kampuose. Tada langas nebesandarus net ir gerai sureguliuotas — pučia, girdisi gatvės triukšmas, žiemą rasoja ar net apledėja stiklo kraštai.",
        "Geriausias laikas keisti tarpines — ruduo prieš šildymo sezoną, bet darbą galima atlikti ir žiemą: vienas langas būna atidarytas tik keliolika minučių.",
      ],
    },
    {
      heading: "Kiek kainuoja tarpinių keitimas",
      paragraphs: [
        "Darbas skaičiuojamas metrais: Vilniuje langų servisai skelbia apie 3 € už metrą be PVM, plius atvykimo mokestį. Standartinei vienos varčios lango daliai reikia maždaug 5–6 metrų tarpinės varčioje ir tiek pat rėme, todėl vieno lango tarpinių keitimas su medžiaga dažniausiai kainuoja 20–40 €.",
        "Dviejų kambarių buto visų langų ir balkono durų tarpinių keitimas paprastai telpa į 30–90 € už darbą; tarpinės kainuoja papildomai. Tikslią sumą meistras pasako išmatavęs langus.",
      ],
    },
    {
      heading: "Kaip parenkamos tarpinės",
      paragraphs: [
        "Tarpinės forma priklauso nuo lango profilio gamintojo — Rehau, Veka, KBE, Aluplast ir kitų. Netinkama tarpinė arba neįsistato į griovelį, arba neprisispaudžia. Užklausoje pridėkite stambaus plano nuotrauką, kurioje matyti sena tarpinė ir profilio kraštas: meistras atsiveš tinkamą tipą.",
        "Pakeitus tarpines, langai sureguliuojami iš naujo, nes nauja guma storesnė už susidėvėjusią. Tarpines verta kartą per metus nuvalyti ir patepti silikoniniu tepalu — taip jos tarnauja ilgiau.",
      ],
    },
  ],
  "meistras.duru-atrakinimas": [
    {
      heading: "Ką daryti, kai užsitrenkė durys",
      paragraphs: [
        "Pirmiausia pasitikrinkite, ar atsarginį raktą turi šeimos narys, kaimynas ar buto savininkas — tai visada pigiausia. Nebandykite durų laužti ar krapštyti spynos patys: sugadintas cilindras ar apgadinta durų varčia kainuos daugiau nei meistro atvykimas.",
        "Jei rakto nėra, pateikite užklausą ir pažymėkite „Skubu“. Parašykite, kokios durys (šarvuotos, medinės, plastikinės), ar jos tik užsitrenkusios, ar užrakintos, ir ar raktas liko spynoje iš vidaus.",
      ],
    },
    {
      heading: "Kiek kainuoja durų atrakinimas Vilniuje",
      paragraphs: [
        "Vilniaus spynų meistrų skelbimuose durų atrakinimas darbo metu prasideda nuo 30 €. Tik užsitrenkusios, bet neužrakintos durys atidaromos greičiausiai ir pigiausiai. Brangiau kainuoja užrakintos saugios klasės spynos ir atvejai, kai cilindrą tenka išgręžti ir pakeisti nauju.",
        "Prieš meistrui atvykstant paklauskite, ar į kainą įskaičiuotas atvykimas ir ar naujas cilindras skaičiuojamas atskirai — taip išvengsite netikėtumų.",
      ],
    },
    {
      heading: "Kokių dokumentų paprašys meistras",
      paragraphs: [
        "Sąžiningas meistras neatrakins durų bet kam. Jis paprašys asmens dokumento ir patvirtinimo, kad būstas jūsų: deklaruotos gyvenamosios vietos, nuomos sutarties, sąskaitos jūsų vardu arba kaimyno ar savininko patvirtinimo. Jei dokumentai liko viduje, pasakykite tai iš anksto — juos galėsite parodyti iš karto, kai durys bus atidarytos.",
      ],
    },
    {
      heading: "Kada verta iš karto keisti spyną",
      paragraphs: [
        "Jei raktas pamestas ar pavogtas, vien atrakinti neužtenka — pakeiskite cilindrą, kad senasis raktas nebetiktų. Tą patį verta padaryti, jei spyna strigo jau anksčiau: stringantis cilindras anksčiau ar vėliau užsikirs visai. Cilindro keitimas trunka apie pusvalandį ir atliekamas to paties vizito metu.",
      ],
    },
  ],
  "santechnikas.indaploves-pajungimas": [
    {
      heading: "Ką apima indaplovės pajungimas",
      paragraphs: [
        "Meistras išpakuoja indaplovę, įstato ją į vietą, prijungia vandens padavimo žarną prie šalto vandens čiaupo, o nuotekų žarną — prie sifono atvado ar kanalizacijos. Nuotekų žarna pakeliama kilpa iki stalviršio apačios, kad nešvarus vanduo iš kriauklės nesubėgtų atgal į indaplovę.",
        "Tada indaplovė išlyginama, prisukama prie stalviršio ar šoninių spintelių, kad atidarius dureles nevirstų į priekį, ir paleidžiamas trumpas ciklas sandarumui patikrinti.",
      ],
    },
    {
      heading: "Įmontuojama ar laisvai statoma",
      paragraphs: [
        "Laisvai statomą indaplovę pajungti greičiausia. Įmontuojamai papildomai reikia pritvirtinti baldinį fasadą prie durelių ir sureguliuoti spyruokles pagal jo svorį, o iš dalies įmontuojamai — dar ir cokolį. Todėl įmontuojamos indaplovės pajungimas trunka ilgiau ir kainuoja arčiau viršutinės kainos ribos.",
        "Keičiant seną indaplovę nauja, parašykite, ar reikia senąją atjungti ir išnešti.",
      ],
    },
    {
      heading: "Ką paruošti prieš meistro atvykimą",
      paragraphs: [
        "Indaplovė turi būti atvežta ir stovėti virtuvėje. Šalia, ne toliau kaip per 1,5 m, reikalinga įžeminta rozetė — indaplovės negalima jungti per ilgintuvą. Užklausoje pridėkite spintelės po kriaukle nuotrauką: iš jos matysime, ar yra čiaupas vandeniui ir atvadas nuotekoms, ar šias dalis meistrui reikės atsivežti.",
      ],
    },
  ],
  "santechnikas.maisytuvo-keitimas": [
    {
      heading: "Kada maišytuvą keisti, o kada taisyti",
      paragraphs: [
        "Lašantį maišytuvą dažnai pavyksta pataisyti pakeitus kasetę ar tarpines — tai pigiau, jei maišytuvas kokybiškas ir jam dar galima gauti dalių. Keisti verta, kai korpusas aptrupėjęs ar užkalkėjęs, sunkiai sukiojasi snapas, laša iš po rankenėlės net su nauja kasete arba maišytuvui daugiau nei 10–15 metų.",
      ],
    },
    {
      heading: "Nuo ko priklauso maišytuvo keitimo kaina",
      paragraphs: [
        "Virtuvės ar praustuvo maišytuvo keitimas paprastai trunka apie valandą. Ilgiau užtrunka, kai senos veržlės po kriaukle prirūdijusios, nėra uždaromųjų ventilių arba prie jungčių sunku prieiti. Vonios maišytuvas ant sienos keičiamas greitai, jei tinka esami ekscentrikai; potinkinis maišytuvas — atskiras, didesnis darbas.",
        "Santechnikai Vilniuje dažniausiai skaičiuoja 15–30 € už valandą, todėl vieno maišytuvo keitimas telpa į 25–50 €. Maišytuvas, lanksčios žarnelės ir ventiliai perkami atskirai.",
      ],
    },
    {
      heading: "Ką parašyti užklausoje",
      paragraphs: [
        "Nurodykite, kur stovi maišytuvas, ar naujas jau nupirktas, ir pridėkite dvi nuotraukas: paties maišytuvo ir jungčių po kriaukle. Jei po kriaukle nėra kampinių ventilių, meistras juos gali sumontuoti to paties vizito metu — vėliau vandenį galėsite užsukti tik tam maišytuvui, o ne visam butui.",
      ],
    },
  ],
  "santechnikas.radiatoriaus-keitimas": [
    {
      heading: "Kaip parinkti naują radiatorių",
      paragraphs: [
        "Svarbiausi trys dalykai: atstumas tarp jungčių, galia ir prijungimo pusė. Seni ketaus radiatoriai dažniausiai turi 500 mm atstumą tarp jungčių — pasirinkus tokį patį, nereikia perdaryti vamzdžių. Galia vatais turėtų būti panaši į seno radiatoriaus: per silpnas nešildys, o per galingas daugiabutyje išbalansuoja stovą.",
        "Daugiabučiams su centriniu šildymu saugiausia rinktis plieninius arba bimetalinius radiatorius, atlaikančius didesnį slėgį. Aliumininiai tinka individualiems namams su uždara sistema.",
      ],
    },
    {
      heading: "Radiatoriaus keitimas daugiabutyje",
      paragraphs: [
        "Šildymo sistema daugiabutyje yra bendra, todėl prieš keisdami radiatorių susisiekite su namo administratoriumi arba šildymo sistemos prižiūrėtoju. Jie pasako, ar keitimą reikia derinti, ir šildymo sezono metu uždaro bei nuleidžia stovą. Paprasčiausia radiatorius keisti nuo gegužės iki rugsėjo, kai sistema ir taip tuščia arba nenaudojama.",
        "Jei prie radiatoriaus yra tvarkingi uždaromieji ventiliai ant abiejų vamzdžių, jį galima pakeisti nenuleidžiant stovo — tada darbą galima atlikti bet kuriuo metu.",
      ],
    },
    {
      heading: "Kiek kainuoja radiatoriaus keitimas",
      paragraphs: [
        "Vieno radiatoriaus prijungimas Vilniuje kainuoja apie 30–70 €. Kaina arčiau viršutinės ribos, kai reikia nupjauti ir išnešti sunkų ketaus radiatorių, pakeisti ventilius ar pritaikyti vamzdžius prie kito atstumo tarp jungčių. Keičiant kelis radiatorius per vieną vizitą, vieno kaina paprastai mažesnė. Radiatorius, ventiliai, termostatinė galvutė ir laikikliai perkami atskirai.",
      ],
    },
  ],
  "elektrikas.kaitlentes-orkaites-pajungimas": [
    {
      heading: "Kaitlentės pajungimas: linija ir automatas",
      paragraphs: [
        "Elektrinės ir indukcinės kaitlentės parduodamos be kištuko, nes jų galia per didelė paprastai rozetei. Jos jungiamos prie atskiros linijos, kurios kabelio skerspjūvis ir automatas parinkti pagal kaitlentės galią. Elektrikas patikrina, ar esama linija tinka, sujungia laidus kaitlentės gnybtų dėžutėje pagal vienos ar trijų fazių schemą ir patikrina įžeminimą.",
        "Jei virtuvėje atskiros linijos nėra, ją reikia atvesti nuo skydelio. Tai atskiras darbas, kurio kaina priklauso nuo atstumo ir to, ar kabelį galima tiesti atvirai.",
      ],
    },
    {
      heading: "Orkaitės pajungimas",
      paragraphs: [
        "Dauguma įmontuojamų orkaičių naudoja iki 3,5 kW ir jungiamos į įžemintą rozetę už orkaitės ar gretimoje spintelėje. Orkaitės ir kaitlentės negalima jungti į tą pačią rozetę ar per ilgintuvą. Meistras įstato orkaitę į nišą, pritvirtina prie spintelės ir patikrina, ar galinė sienelė turi ventiliacijos tarpą.",
      ],
    },
    {
      heading: "Ką paruošti ir ko nedarome",
      paragraphs: [
        "Stalviršyje jau turi būti išpjauta anga kaitlentei; jei jos nėra, parašykite — angos pjovimas vertinamas atskirai. Užklausoje nurodykite kaitlentės ir orkaitės galią iš etiketės ir pridėkite jungties vietos nuotrauką.",
        "Dujinių kaitlenčių ir orkaičių nejungiame: pagal saugos reikalavimus tai gali atlikti tik atestuoti dujų įrangos specialistai.",
      ],
    },
  ],
  // Existing pages with Search Console impressions at weak positions (2026-12).
  "sodas.medziu-genejimas-pjovimas": [
    {
      heading: "Medžių pjovimas mieste: kaip tai vyksta",
      paragraphs: [
        "Vilniuje medžiai dažniausiai pjaunami dalimis nuo viršaus, nes sklypuose šalia namų, tvorų ir elektros laidų nėra vietos medį nuversti visą. Arboristas užlipa su įranga arba dirba iš keltuvo, nuleidžia šakas ir kamieno dalis virvėmis, o žemėje jos supjaustomos.",
        "Genėjimas — mažesnis darbas: pašalinamos sausos, lūžusios ar pastatui trukdančios šakos, sumažinamas arba praretinamas vainikas. Lapuočius geriausia genėti ramybės laikotarpiu nuo vėlyvo rudens iki pavasario.",
      ],
    },
    {
      heading: "Nuo ko priklauso medžio pjovimo kaina",
      paragraphs: [
        "Kainą lemia medžio aukštis ir storis, tai, ar jį galima versti visą, ar reikia pjauti dalimis, ir kas yra aplink: pastatai, laidai, tvora. Nedidelio medžio nupjovimas atviroje vietoje kainuoja nuo 60 €, o aukšto medžio pjovimas dalimis prie namo — 200 € ir daugiau.",
        "Atskirai sutariama dėl šakų smulkinimo ar išvežimo, kamieno supjaustymo malkoms ir kelmo frezavimo. Parašykite užklausoje, ko iš šių darbų reikia — taip gausite tikslesnę kainą.",
      ],
    },
    {
      heading: "Ar reikia leidimo medžiui pjauti",
      paragraphs: [
        "Vaismedžiams leidimo paprastai nereikia. Didesniems miesto teritorijoje augantiems medžiams gali būti taikoma saugotinų medžių tvarka — tada prieš pjaunant reikia savivaldybės leidimo. Prieš užsakydami pasitikrinkite Vilniaus miesto savivaldybėje; avarinės būklės medžiams leidimas išduodamas paprasčiau.",
      ],
    },
    {
      heading: "Ką parašyti užklausoje",
      paragraphs: [
        "Nurodykite medžių skaičių, rūšį ir apytikslį aukštį, parašykite, ar prie medžio galima privažiuoti technika, ir pridėkite nuotrauką, kurioje matyti visas medis ir kas yra aplink jį.",
      ],
    },
  ],
  "valymas.kilimu-valymas": [
    {
      heading: "Kilimų ir kiliminės dangos valymo būdai",
      paragraphs: [
        "Kiliminė danga ir dideli kilimai valomi vietoje ekstrakciniu būdu: į plaušą purškiamas valiklio tirpalas ir iš karto išsiurbiamas kartu su purvu. Taip išvalomas gylis, kurio paprastas siurblys nepasiekia, pašalinamos dėmės ir kvapai.",
        "Mažesnius kilimus galima išvežti valyti į plovyklą ir parvežti sausus. Natūralaus šilko ar rankų darbo vilnonius kilimus valykite tik pas specialistus — nurodykite tai užklausoje.",
      ],
    },
    {
      heading: "Nuo ko priklauso kilimų valymo kaina",
      paragraphs: [
        "Kaina skaičiuojama pagal plotą kvadratiniais metrais, plaušo ilgį ir dėmių kiekį. Kelių kvadratinių metrų kilimo valymas namuose kainuoja nuo 30 €, o kiliminės dangos valymas visame kambaryje ar biure — iki 100 € ir daugiau, priklausomai nuo ploto.",
        "Gyvūnų šlapimo, vyno ar kavos dėmėms reikia papildomo apdorojimo, todėl jas paminėkite iš anksto. Pigiau išeina, kai tą pačią dieną valomi keli kilimai arba kartu ir minkšti baldai.",
      ],
    },
    {
      heading: "Kiek laiko džiūsta kilimas",
      paragraphs: [
        "Po ekstrakcinio valymo kilimas būna drėgnas, bet ne šlapias. Šildomoje ir vėdinamoje patalpoje jis išdžiūsta per 4–8 valandas, storo plaušo danga — iki paros. Kol kilimas džiūsta, nestatykite ant jo baldų metalinėmis kojelėmis, kad neliktų rūdžių dėmių.",
      ],
    },
  ],
  "sodas.sniego-valymas": [
    {
      heading: "Ką apima sniego valymas",
      paragraphs: [
        "Privačiuose namuose dažniausiai valomi įvažiavimai, takai, laiptai ir automobilių stovėjimo vietos. Sniegas nukasamas arba nupučiamas sniego valytuvu ir sukraunamas sklypo pakraštyje, kur netrukdo ir tirpdamas neužlieja tako. Pagal pageidavimą takai pabarstomi smėliu arba druskos mišiniu.",
        "Sniego valymas nuo stogų ir varveklių šalinimas yra aukštalipių darbas — jį aprašykite atskirai, įvertinsime individualiai.",
      ],
    },
    {
      heading: "Vienkartinis valymas ar visas sezonas",
      paragraphs: [
        "Po didelio snygio meistrai būna užimti, todėl užklausą pateikite kuo anksčiau ryte arba dar iš vakaro, kai prognozuojamas sniegas. Jei patys valyti negalite visą žiemą, užklausoje parašykite, kad ieškote nuolatinio žmogaus — reguliarus valymas po kiekvieno snygio paprastai kainuoja mažiau nei pavieniai iškvietimai.",
      ],
    },
    {
      heading: "Nuo ko priklauso sniego valymo kaina",
      paragraphs: [
        "Kainą lemia valomas plotas, sniego storis ir ar jis jau suvažinėtas bei apledėjęs. Tipinio kiemo įvažiavimo ir takų nuvalymas kainuoja 30–80 €. Užklausoje nurodykite apytikslį plotą kvadratiniais metrais, ar yra kur sukrauti sniegą ir ar reikia barstyti.",
      ],
    },
  ],
  "sodas.kelmu-frezavimas": [
    {
      heading: "Kelmų frezavimas ar rovimas",
      paragraphs: [
        "Frezuojant kelmą specialus įrenginys susmulkina medieną į drožles iki 10–30 cm žemiau žemės paviršiaus. Šaknys lieka žemėje ir supūva, o vietą iš karto galima užpilti žemėmis ir užsėti veja. Frezai užtenka maždaug metro pločio praėjimo, todėl veja ir trinkelės nenukenčia.",
        "Kelmų rovimas ekskavatoriumi pašalina kelmą su šaknimis, bet palieka didelę duobę ir reikalauja privažiavimo sunkiajai technikai. Jis pasirenkamas, kai toje vietoje bus statoma ar klojami pamatai.",
      ],
    },
    {
      heading: "Kiek kainuoja kelmų frezavimas",
      paragraphs: [
        "Kaina priklauso nuo kelmo skersmens, medžio rūšies ir kelmų skaičiaus. Vieno vidutinio kelmo frezavimas kainuoja nuo 40 €, o keli dideli kelmai — iki 150 € ir daugiau. Kietų lapuočių (ąžuolo, uosio) kelmai frezuojami ilgiau nei eglės ar pušies.",
        "Kadangi nemažą kainos dalį sudaro technikos atvežimas, kelis kelmus pigiau frezuoti per vieną atvykimą.",
      ],
    },
    {
      heading: "Ką parašyti užklausoje",
      paragraphs: [
        "Nurodykite kelmų skaičių, kiekvieno skersmenį ties žeme ir aukštį, parašykite, ar pro vartelius praeis apie metro pločio įrenginys, ir pridėkite nuotrauką. Jei žinote, kad šalia eina kabeliai ar vamzdžiai, būtinai tai paminėkite.",
      ],
    },
  ],
};
