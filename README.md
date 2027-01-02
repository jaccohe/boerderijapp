# Boerderijapp

Webapp voor veehouderij en akkerbouw op https://boerderijapp.nl. Gewone HTML en JavaScript, zonder bouwstap. Opgezet zoals Kraamapp: de app staat op GitHub Pages, boeren loggen in met Google, en de gegevens staan in een Google Sheet in hun eigen Drive.

## Bestanden

| Bestand | Wat het doet |
| --- | --- |
| `index.html`, `app.js`, `style.css` | de app |
| `monster.js` | de pagina Monstername, opgeroepen door `app.js` |
| `config.js` | adres van de inlogserver en de openbare Google-sleutels |
| `pwa.js`, `sw-app.js`, `sw.js`, `manifest.webmanifest`, `icons/` | installeren, werken zonder internet, bijwerken |
| `kiezer.html`, `kiezer.js` | bestandskiezer van Google voor een gedeeld bedrijf |
| `inlogserver/` | PHP-bestand dat gebruikers ingelogd houdt, voor `login.boerderijapp.nl` |
| `percelen/`, `gereedschap/percelen.py` | de voorlopige gewaspercelen van het nieuwste jaar, en het script dat ze maakt |
| `lib/`, `fonts/` | Leaflet 1.9.4, SheetJS 0.18.5, pdf.js 3.11.174, PMTiles 4.5.0, Tesseract.js 7.0.0 met Nederlandse taalgegevens (Apache 2.0, in `lib/lezen`), lettertype Signika |

## Met en zonder account

De landkaart is om te kijken: tik land aan en je krijgt informatie. Bij **Werkkaarten** (`V.werkkaarten`) staan alle werkkaarten, open en klaar. Die pagina open je uit het menu op de kaart, uit de menubalk als daar plek is, en anders vanaf Vandaag. Wie een link van een werkkaart opent, vindt hem daar ook terug onder Ontvangen, zonder account. Die staan alleen op het toestel (`boerderijhulp1ontv`), met de link zelf als inhoud. Achterin de link staan een nummer van de werkkaart en het moment van opslaan. Daarmee vervangt een gewijzigde werkkaart bij de ontvanger de oude, met de vinkjes van land dat hetzelfde bleef. Links van voor die tijd hebben dat niet en blijven gewoon werken. Op het plaatje en bij de ontvanger staan de perceelgrenzen van RVO er dun overheen. Die zitten niet in de link: het toestel haalt ze zelf op. De loonwerker stuurt een klaarmelding terug met een korte link (`#m=`, `mlL` en `leesM` in `app.js`): nummer van de kaart, datum, vinkjes, verbeterde grashoogtes en een notitie van hoogstens 120 tekens, compact opgeslagen (`KT`, de volgorde daarvan nooit wijzigen). De boer zet dat met één tik bij zijn werkkaart. Met **Nieuwe werkkaart** (`ui.kies` in `app.js`) tik je land bij elkaar en deel je dat met de loonwerker. Land dat daarbij nieuw is, komt pas bij Mijn percelen als de werkkaart echt gemaakt wordt.

Eigen land toevoegen (`ui.multi` en `ui.mp` in `app.js`) gaat in drie stappen: alles aantikken, voorstellen om samen te voegen wat met hetzelfde gewas aan elkaar vastzit, en een lijst met namen. De app vult als naam de straat vlakbij in (Locatieserver van PDOK). Pas bij **Bewaren** gaat alles in een keer naar het bedrijf. Zonder account komt het inloggen ook pas dan, en de keuze blijft in `sessionStorage` staan. Wijzigen en verwijderen kan bij een aangetikt perceel, of voor meerdere tegelijk in de lijst bij Mijn percelen (`nmD`). Land waar dieren lopen kan niet weg. Bij samenvoegen kan ook een deel van een perceel mee: dan trek je eerst een lijn (`dkStart`).

De grondkaart (`GRS` en `grLaag` in `app.js`) is de Bodemkaart van Nederland van PDOK. Die gebruikt bijna 200 kleuren; de app zet elke officiële kleur om naar een grondsoort. De legenda noemt alleen wat in beeld is, de beste grond voor gras eerst. Weiden rekent met `GRO`, de gemeten grasopbrengst per streek (RIVM, zes jaar). Komt PDOK met andere kleuren, dan moet de lijst `GRS` opnieuw worden gemaakt: vraag per kleur de bodem op met GetFeatureInfo.

Regel: wat alleen rekent of iets laat zien werkt zonder account, inloggen is alleen nodig om iets van je eigen bedrijf te bewaren. Zonder account zijn er de landkaart (informatie, meten, samenvoegen, splitsen), alle rekenhulpen, werkkaarten maken en delen, en gras vergelijken. Wat iemand dan invult staat alleen in `sessionStorage` van het tabblad (`gst` en `ci` in `app.js`). Na het inloggen vraagt `online.verder()` of het mee moet naar het bedrijf. Een opdrachtlink bekijken kan ook zonder account. Rondkijken in de rest kan met het voorbeeldbedrijf (`demo`), dat niets bewaart. De rest, zoals dieren, voer en teelt van het eigen bedrijf, werkt pas als iemand is ingelogd en een bedrijf in Google Drive heeft geopend (`VOL`). Gegevens die nog van vroeger op een toestel staan, blijven bewaard en gaan bij het inloggen mee.

Goed moment in Gewassen (`GM` en `gmL` in `app.js`) toont per gewas wanneer zaaien, oogsten en spuiten meestal goed uitkomt. De periodes komen van WUR, RVO, IRS en teelthandleidingen; gewassen zonder goede bron staan er bewust niet in. Het weer komt van MET Norway, met een plek op twee decimalen. Het is een tip: de app geeft geen advies over middelen of hoeveelheden.

Groei van grasland in Gewassen (`grSt` en `grSn` in `app.js`) gebruikt WDVI, net als Gras vergelijken, en zoekt naar plotselinge dalingen als teken van maaien of kort grazen. De beelden worden pas opgehaald als Grasland openstaat.

Warmte en vocht in Gewassen (`WVG`, `WVB` en `wvSt` in `app.js`) rekenen met dagwaarden van het KNMI, die de browser zelf ophaalt bij daggegevens.knmi.nl. Het KNMI heeft aangekondigd die dienst te vervangen door het Dataplatform, waarvoor een sleutel nodig is. Valt hij weg, dan verdwijnen alleen de regels over warmte en vocht.

Grafieken (`gf` en `gfS` in `app.js`) zijn losse SVG's. Kleuren zijn `--k1` tot en met `--k8` in `style.css`, in die volgorde nagerekend op kleurenblindheid in licht en donker. Alles met `data-tip` toont bij aantikken zijn waarde onder de grafiek. Grafieken gebruiken alleen wat er al is en blijven weg bij te weinig gegevens.

Tankmelk bij Voer (`tankV`, `tmAdv` en `TMV` in `app.js`) leest de uitslag per levering uit pdf, Excel, CSV of geplakte tekst. Elke levering is een regel van soort `tm` met een vast id (`tm-` en de datum), zodat opnieuw inlezen of later een koppeling, bijvoorbeeld via JoinData, dezelfde regel aanvult. De bronnen van de streefwaarden staan in het commentaar bij `tmU`. De app geeft alleen een richting en past het rantsoen nooit zelf aan.

Voeradvies op de proef (`pfU` en `pfK` in `app.js`, soort `pf`) begint vanzelf als het rantsoen van melkkoeien verandert, door een nieuwe pdf of doordat de boer zelf kilo's aanpast. De oude en nieuwe regels staan in de proef, want het rantsoen zelf wordt overschreven. De app vergelijkt drie weken ervoor met week drie tot en met vijf erna, en noemt een verschil pas als het groter is dan de gewone schommeling tussen leveringen. Melkgeld rekent met vet en eiwit, voerkosten alleen met voer dat verandert. Het advies van de adviseur blijft bij een eigen wijziging bewaard als `ka`. Doelen (`tmVs`) zijn een voorstel; de boer beslist.

Een schermafbeelding (`fotoL`, `tmBl` en `tmFoto` in `app.js`) leest de app op het toestel zelf met Tesseract (`lib/lezen/`, 6 MB, alleen opgehaald als iemand het gebruikt). De afbeelding gaat nergens heen. Gemaakt voor de twee schermen Laatste leverantie en Alle leveranties van de MelkApp. De app leest twee of drie keer en markeert wat verschilt; de boer kijkt altijd eerst na.

Delen vanuit een andere app (`share_target` in het manifest) werkt alleen in de geïnstalleerde app op Android. `sw-app.js` zet het bestand klaar op het toestel, `deelIn` leest het in en herkent zelf of het een rantsoen, kuiluitslag, MPR, stallijst of tankmelk is.

Deellinks (`#k=`) bevatten alles zelf, er staat niets op een server. Percelen van RVO gaan mee als een punt, en wie de link opent haalt de grens op bij PDOK. Zelf getekend land gaat met zijn grens mee. De oude links (`#o=`) moeten blijven werken.

Voor de loonvoerder is er **Delen** bij Voer, Rantsoen (`rlD` in `app.js`). Die krijgt alleen een plaatje met de laadlijsten (`rlPix`), of de lijst als tekst als het toestel geen plaatje kan delen. Er gaat geen link mee: zonder server wordt die te lang. Eerder verstuurde links (`#r=`) moeten blijven openen (`leesRl`, `rlV`). Soort `rdl` (id `rldeel`) onthoudt per rantsoen wat er het laatst is gedeeld; wijkt het rantsoen daarvan af, dan staat er bij Voer en op Vandaag dat de gedeelde lijst niet meer klopt (`rlOud`). Bij de ontvanger staat in `boerderijhulp1rl` welke lijst per rantsoen de nieuwste is, zodat een oude link dat zelf zegt.

## Gras vergelijken

`grasD` in `app.js` zet grasland op volgorde met de nieuwste heldere beelden van Sentinel-2 en Landsat (HLS), via Microsoft Planetary Computer. Er wordt niets van bewaard. Het geeft met opzet geen kilo's: in de praktijktest van Wageningen (rapport 1251) was dat per snede te onnauwkeurig. Radar en doorrekenen met verwachte grasgroei zijn geprobeerd en hielpen niet; de cijfers staan in het commentaar bij `EXL`.

## Gegevens

Op het toestel staat alles in `localStorage` onder `boerderijhulp1`. Verander die naam niet, dan raken gebruikers hun gegevens kwijt. Online krijgt elke wijziging een nieuwe regel in het blad `Gegevens` (id, soort, tijd, JSON); per id telt de nieuwste. Soort `lw` is werk voor klanten uit het vroegere tabje Werk: dat blijft bewaard, maar de app toont het niet meer. Soort `groep` is een groep vee met zijn plek (`w`), soort `plek` een stal of andere plek die geen perceel is. Een dier onthoudt zijn groep in `gr` en zijn eigen locatie in `w`, `wt` en `wd`; zonder eigen `w` geldt die van de groep. Met `wm` op de groep (methode, percelen, dagen) rekent de app zelf uit waar de groep loopt, geteld vanaf `w` en `d`; per dag wordt niets opgeslagen. De grashoogte staat op het perceel: `gh` (cm) en `ghd` (dag van meten); `grasKg` rekent om naar droge stof. Elke verplaatsing is een regel van soort `vp`, die blijft als het dier van de lijst gaat. Het UBN per locatie staat in `inst` onder `ubns`. Een dier onthoudt in `ub` het UBN van de laatste stallijst; zijn er meer UBN's, dan zet `hLoc` de dieren bij het inlezen op de goede locatie. Het register van verplaatsingen (`regL`, `maakPdf`) komt helemaal uit de `vp`-regels; adressen en UBN staan in `inst` onder `adrs` en `ub1`. Soort `silo` is een vaste sleufsilo of kuilplaat (`op`, `l`, `b`, `w`); een kuil verwijst ernaar met `si`. Komt een kuil uit de rekenhulp, dan is `od` de dag van de oogst en `wk` de werkkaart waar hij van is. Met `op` 't' is het een torensilo voor brok: `cap` ton past erin, `vr` ton op dag `d`, en de app telt zelf af. In `gr` staan de groepen die eruit eten, met de kilo's per dier, of leeg als de app de brok per koe volgt. Een werkkaart bewaart de grashoogte in `gh` en per stuk land in `pg`, altijd als maat van de grashoogtemeter. In de korte link staat hij achteraan, zodat een oudere app de link gewoon opent. De app meldt niets bij RVO; los daarvan staat `sg`, de melkstal voor de brok. Soort `vl` (id `verhuis`) is de verhuislijst na Koeien verdelen: per koe `[id, naar, van, waar, ubn, groep]`; verhuisd is ze als haar `sg` gelijk is aan `naar` en haar locatie daar niet tegenin gaat. In `inst.wk` staat per eigen locatie bij welke melkstal die hoort (stal, `-` geen, `*` meer dan een); Een groep melkkoeien hoort vast bij een melkstal, ook als hij weidt: `gmG` leidt dat af uit de naam, de stal waar hij staat of de laatste stal, en anders staat het antwoord in `ms` op de groep (`*` = niet bij een melkstal). `mkN` zegt in welke stal een koe echt staat: eerst de locatie, dan de groep, dan `sg`. Is haar locatie bekend, dan verhuist die mee en komt er een `vp`-regel met `mk`.

Elke meting van de grashoogte is een eigen regel van soort `gm`: perceel (`pid`), hoogte (`c`), dag (`d`) en het punt op de kaart (`x`). Het gemiddelde van de laatste meetdag staat op het perceel.

`V.palen` (Paaltjes zetten) leidt de draden af uit de gedeelde randen van delen met hetzelfde splitsmerk (`sp`), en bij stripweiden uit `wm.dr` op de groep. Welke paaltjes al staan, staat alleen op dit toestel, in `localStorage` onder `boerderijhulp1p`. Op Vandaag rekent `drN` uit welke draden er vandaag verzet worden, `drV` tekent ze.

Weide-uren staan op de groep in `wu` en worden uitgerekend, niet per dag bewaard: `p` zijn afgesloten weideperiodes, `u` de gewone uren per dag met de datum vanaf wanneer, `a` afwijkende dagen. `b` is de dag sinds wanneer ze binnen blijven terwijl de groep op het land staat. `put` sluit een periode als een groep naar binnen gaat (`wuNa`).

Het blad `Gegevens` is de opslag en staat verborgen. Daarnaast schrijft de app leesbare tabbladen (`bladL`, `bladO` en `bladen` in `app.js`): Overzicht, Dieren, Percelen, Voorraad, Rantsoen, Werkkaarten, Verplaatsingen, Grashoogte, Tankmelk en Monstername. Die leest de app nooit terug. Ze worden in hun geheel vervangen nadat een toestel iets heeft verstuurd, hoogstens eens per 30 seconden, en verder een keer per dag. De app herkent ze aan een vast `sheetId` (`BLT`); verander die nummers niet. Komt er een soort gegevens bij die iemand wil teruglezen, zet die dan ook in `bladL`.


## Monstername

`monster.js` helpt bij de melkcontrole: welke koe waar staat, de kg en het potje. De ingang is de knop bij Vee (`mnK` in `app.js`), de pagina is `V.monster`. `app.js` geeft alles mee wat het bestand nodig heeft, zodat namen niet botsen. Klikken gaan via `data-a="mn"` met de actie in `data-m`.

- Soort `mb` is een bezoek: dag `d`, stal `st`, indeling `mi`, monster per melking `s`, tijden `tm`, en per koe in `c` het potje `j`, reden `n` en opmerking `t`. Soort `mg` is een groep: bezoek `b`, melking `m`, kant `s`, volgnummer `n`, en per stand koe `c`, kg `k`, tellerstanden voor het aftrappen `p` en klaar `d`. Een koe staat erin met haar id, of als `#nummer` als de app haar niet kent.
- Elke tik staat meteen op het toestel in `boerderijhulp1mn`. Een groep gaat pas naar het bedrijf (`write`) als hij klaar is, of als je de pagina verlaat.
- De indeling van de melkstal staat als `mi` bij de stal in `inst.st`, of in `inst.mi` als er geen stallen zijn. Niets daarvan is verplicht.
- Uit de app komen: de koeien per stal (`mkN`), droge koeien, wachttijd voor melk, en wat een koe ongeveer geeft.
- Een koe die hier gemolken wordt maar volgens de app ergens anders staat, is een vergeten verplaatsing (`elders`). Bij het invullen staat er een knop bij, en op Controle staan ze samen in een lijst. Verplaatsen gaat met `vlZ`, `grBij` en `vpM` uit `app.js`, dus met register, groep en verhuislijst. Per koe bewaart `w` waar ze stond bij het invullen, zodat een latere verplaatsing niet wordt teruggedraaid.
- Welk potje van welke koe is volgt alleen uit de plek in de doos: linksboven is 1, en zo verder per rij. De app toont het nummer en wijst het potje aan in een tekening van de doos. De boer schrijft het nummer met een stift op het potje; er zit geen code op. Een doos is standaard 10 bij 10 potjes. Bij meer koeien komt er een doos bij en lopen de nummers door (`doosN`): doos 2 begint met potje 101.
- De pdf van een bezoek (`pdf`) loopt via `maakPdf` en `regOp` in `app.js`, net als het verplaatsingsregister.
- Kg gaan alleen naar de melk per koe (`mlk`) als iemand daarop tikt, omgerekend naar liters (1,03 kg per liter).
- Alle invoer van koe en kg loopt door `invoer`. Komt er later een kastje aan de melkstal, dan kan dat daar binnenkomen.
- Werk met één telefoon per melking: per id telt de nieuwste regel, en twee telefoons zouden dezelfde potnummers uitdelen.

## Percelen van RVO, elk jaar

PDOK geeft live alleen de laatste **definitieve** opgave. De **voorlopige** opgave van het nieuwe jaar komt rond eind juni uit, alleen als groot bestand. Die staat omgezet in `percelen/`. De app gebruikt steeds het nieuwste jaar van de twee, zonder aanpassing in de code:

- **Voorlopige kaart:** de actie *Percelen bijwerken* kijkt van juni tot en met september elke maandag of er een nieuwe is en zet die online.
- **Definitieve kaart:** heeft PDOK dat jaar zelf, dan schakelt de app vanzelf over.

Staat de nieuwe kaart er in juli niet: **Actions → Percelen bijwerken → Run workflow**. GitHub zet een geplande actie uit als er 60 dagen niets in de repository verandert; klik dan eerst op **Enable workflow**.

## Online zetten

1. **GitHub Pages:** Settings → Pages → Deploy from a branch, `main`, `/ (root)`. Custom domain: `boerderijapp.nl`.
2. **DNS van boerderijapp.nl:** A-records naar `185.199.108.153`, `185.199.109.153`, `185.199.110.153` en `185.199.111.153`; `www` als CNAME naar `jaccohe.github.io`. Zet daarna Enforce HTTPS aan.

De landkaart werkt nu. Voor accounts:

3. **Google Cloud:** maak een nieuw project. Zet Google Sheets API, Google Drive API en Google Picker API aan.
   - Branding: naam Boerderijapp, `https://boerderijapp.nl`, `/privacy.html`, `/voorwaarden.html`, geautoriseerd domein `boerderijapp.nl`. Laat het logo leeg.
   - Data Access: alleen `.../auth/drive.file`.
   - Audience: External, en daarna Publish app. Anders verloopt de inlog na 7 dagen.
   - OAuth client ID (Web application): JavaScript origin `https://boerderijapp.nl`, redirect URI `https://login.boerderijapp.nl/`.
   - API key: beperkt tot `https://boerderijapp.nl/*` en de Picker API.
4. **Inlogserver:** maak `login.boerderijapp.nl` met HTTPS aan bij de webhosting, met het A-record naar die hosting. Zet er `inlogserver/index.php` neer, en `config.voorbeeld.php` als `config.php` met het client ID en client secret. Zet `config.php` nooit op GitHub. Het adres hoort "klaar voor gebruik" te melden.
5. Vul `config.js` in.

## Wijzigen en testen

Wijzig `sw.js` nooit zelf. `.github/workflows/versie.yml` schrijft dat bestand na elke samenvoeging opnieuw, met het aantal commits als versienummer. Zo krijgen telefoons de nieuwe versie en geeft het nummer geen conflict. De code voor werken zonder internet staat in `sw-app.js`.

```sh
npm install
npx playwright install chromium
npm test
```

De tests gebruiken een nagebootst Google. De inlogservertests hebben PHP nodig.
