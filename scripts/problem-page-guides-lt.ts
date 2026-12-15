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
};
