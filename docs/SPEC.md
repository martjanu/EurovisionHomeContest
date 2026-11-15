# Specifikacija

Eurovizijos spėjimų žaidimas draugų kompanijoms. Mobili programėlė: pirma Google Play, vėliau App Store.

Būsena: sutarta su autoriumi 2026-11-15. Programėlė prijungta prie Supabase ir veikia su svečio paskyromis; Google, Apple, Facebook ir el. pašto prisijungimai dar neįjungti.

## Technologijos

- **Klientas:** Expo (React Native, TypeScript), vienas kodas Android ir iOS.
- **Backendas:** Supabase (Postgres, Auth, Realtime).
- **Kalbos:** lietuvių ir anglų nuo pirmos versijos.
- **Prisijungimas:** Google, Apple, Facebook, el. paštas.
- **Pinigai:** nėra. Žaidžiama tik dėl taškų, be įnašų ir prizų.

## Žaidimo taisyklės

Konkursą sudaro trys etapai: 1 pusfinalis, 2 pusfinalis, finalas. Visų etapų taškai sumuojami, laimi surinkęs daugiausiai.

### Pusfinaliai

- Žaidėjas pažymi šalis, kurios nepateks į finalą.
- Pažymėti reikia lygiai tiek šalių, kiek iš to pusfinalio iškrenta.
- Už kiekvieną atspėtą šalį: 1 taškas.
- Atspėjus visas iškritusias šalis: papildomas 1 auksinis taškas. Jis vertas 1 įprasto taško ir rodomas žvaigždute.

### Finalas

- **Paskutinės 3 vietos:** žaidėjas nurodo 3 šalis. Už kiekvieną, kuri tikrai liko tarp 3 paskutinių, 1 taškas. Tiksli vieta nesvarbi.
- **Top 10:** žaidėjas surikiuoja 10 šalių į 1–10 vietas. Tiksli vieta: 2 taškai. Paklaida per vieną vietą: 1 taškas. Paklaida skaičiuojama pagal tikrą šalies vietą, todėl 10-a spėta ir 11-a likusi šalis gauna 1 tašką.

### Užrakinimas

- Kiekvieno etapo spėjimai užsirakina automatiškai iš anksto nustatytu laiku, artimu oficialiam balsavimo sustabdymui transliacijoje.
- Laiką kiekvienam etapui nustato administratorius. Hostas užrakinimo nevaldo.
- Iki užrakinimo kitų žaidėjų spėjimai nematomi.

### Rezultatai

- Oficialius rezultatus suveda tik administratorius, vieną kartą visiems kambariams.
- Šalių sąrašas visiems vienodas ir oficialus. Hostas jo neredaguoja.

## Kambariai

- Kambarį sukuria hostas. Kambarys yra privatus arba viešas.
- **Privatus:** prisijungiama tik per kodą arba nuorodą.
- **Viešas:** matomas sąraše, prisijungti gali bet kas.
- Hostas gali pakviesti ir pašalinti dalyvius.
- Kiekvienas kambarys turi savo lentelę.
- Yra ir bendra pasaulinė visų žaidėjų lentelė.
- Žaidėjo spėjimai yra vieni visam konkursui ir galioja visuose jo kambariuose.

## Administratorius

- Administratorius yra projekto autoriaus paskyra. Ji kartu yra ir įprastas dalyvis: spėja, jungiasi į kambarius, matoma lentelėse.
- Administratoriaus teisė saugoma duomenų bazėje kaip paskyros žyma (`is_admin`), nustatoma rankiniu būdu Supabase. El. pašto adresas į kodą ir repozitoriją nerašomas.
- Tik administratorius profilyje mato papildomą skirtuką „Administravimas“.
- Skirtuke kiekvienam etapui:
  - **Pusfinalis:** pažymi šalis, kurios nepateko į finalą.
  - **Finalas:** surikiuoja šalis į galutines vietas.
  - Nustato užrakinimo laiką.
- Rezultatai turi dvi būsenas: juodraštis ir paskelbta. Juodraštį mato tik administratorius.
- Mygtukas „Paskelbti“ su patvirtinimu paskelbia etapo rezultatus visiems iškart: perskaičiuojami taškai, atsinaujina visų kambarių ir pasaulinė lentelė, žaidėjai gauna pranešimą.
- Paskelbtus rezultatus galima pataisyti ir paskelbti iš naujo, taškai persiskaičiuoja.
- Teisės tikrinamos serveryje (Supabase RLS), ne tik programėlėje.

## Dizainas

- Vienas tamsus dizainas. Šviesaus režimo ir perjungiklio nėra.
- Minimalistinis, kompaktiškas, su aiškiomis ikonėlėmis.
- Tekstas įprasto dydžio (apie 15–16 pt), eilutės ne žemesnės nei 44–48 pt.
- Vienas pagrindinis veiksmas ekrane, apačioje.
- Gerbiamas telefone nustatytas šrifto dydis.

### Paletė

| Paskirtis | Spalva |
|---|---|
| Fonas | `#101116` |
| Kortelė | `#1A1C23` |
| Linija | `#2A2D37` |
| Tekstas | `#F2F3F5` |
| Antrinis tekstas | `#9096A3` |
| Pagrindinė (smaragdas): veiksmai, aktyvus skirtukas, žaidėjo eilutė | `#3FD0BE` |
| Antroji (koralas): pažymėtos šalys, likęs laikas, etapo taškai | `#FF8C6B` |
| Auksinė: auksinis taškas, pirma vieta | `#F2C14E` |

### Ekranai

1. Prisijungimas ir paskyros kūrimas.
2. Pradžia: artimiausias etapas, likęs laikas, mano kambariai.
3. Spėjimas, pusfinalis: šalių sąrašas su žymėjimu.
4. Spėjimas, finalas: paskutinių 3 pasirinkimas ir top 10 rikiavimas.
5. Kambario lentelė, su kitų spėjimais po užrakinimo.
6. Pasaulinė lentelė.
7. Kambario kūrimas, kvietimas, dalyvių valdymas (hostui).
8. Viešų kambarių sąrašas ir prisijungimas per kodą.
9. Profilis ir nustatymai: kalba, atsijungimas, paskyros trynimas.
10. Administravimas (tik administratoriui, pasiekiamas iš profilio): šalys, užrakinimo laikai, rezultatų suvedimas ir paskelbimas.

Apatinė juosta: Pradžia, Spėjimai, Lentelė, Profilis.

## Duomenų modelio eskizas

- `profiles`: naudotojas, vardas, avataras, kalba, `is_admin`.
- `contests`: metai, pavadinimas.
- `shows`: etapas (pusfinalis 1, pusfinalis 2, finalas), užrakinimo laikas, kiek šalių iškrenta, rezultatų būsena (juodraštis arba paskelbta).
- `entries`: šalis konkrečiame etape.
- `results`: pusfinalyje ar šalis praėjo, finale galutinė vieta.
- `predictions`: žaidėjo spėjimas etapui.
- `rooms`: pavadinimas, hostas, viešas ar privatus, kvietimo kodas.
- `room_members`: kambario dalyviai.
- Taškai skaičiuojami duomenų bazėje iš `predictions` ir `results`.

## Atviri klausimai

- **Pavadinimas.** „Eurovision“ yra EBU prekės ženklas, jo negalima naudoti pavadinime ir logotipe. Reikia savo pavadinimo.
- **Lygiosios.** Auksinis taškas yra tik +1, todėl atskiro lygiųjų sprendimo nėra. Kol kas vienodai surinkę dalijasi vietą.
- **Facebook prisijungimas.** Reikia Meta programėlės peržiūros, gali užtrukti.
- **Apple prisijungimas.** Privalomas iOS versijoje, nes siūlomi kiti socialiniai prisijungimai.
- **Paskyros trynimas.** Abi parduotuvės reikalauja, kad naudotojas galėtų ištrinti paskyrą iš programėlės.
