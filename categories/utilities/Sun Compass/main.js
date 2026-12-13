// Sun-Guided Qibla Direction Finder for KryonOS (ES5 / Duktape)
// Supports 240x135, 240x320, 320x240 + Auto Day/Night Detection & Theme

var SW = System.screenWidth();
var SH = System.screenHeight();
var IS_LANDSCAPE = (SW > SH);
var IS_TINY = (SH <= 160); // 240x135 compact mode

// Sliced Double-Buffering (Rule 4)
var SLICE_H = 15;
var SLICES = Math.ceil(SH / SLICE_H);
var useSprite = System.createSprite(SW, SLICE_H);

// Base Colors (16-bit RGB565)
var C_PRIMARY   = 0x0268;
var C_PRIMARY_L = 0x034B;
var C_TAB_BG    = 0x0123;
var C_ACCENT    = 0xFEA0;
var C_FOCUS     = 0x0578;
var C_TAB_TEXT  = 0x8658;
var C_SUN_RING  = 0xFFB3;
var C_SUN_DOT   = 0xFE05;
var C_SUN_NEED  = 0xF3E2;
var C_ORANGE    = 0xE280;
var C_RED       = 0xD165;
var C_BAR       = 0x2104;
var C_SKY       = 0xDFBF;
var C_SAND      = 0xEF56;
var C_WHITE     = 0xFFFF;
var C_BLACK     = 0x0000;

// Dynamic Day / Night Theme Palette
var TH = {
    isNight: false,
    bg: 0xCEDB,
    modalBg: 0xEF7E,
    card: 0xFFFF,
    dial: 0xFFFF,
    ring: 0x9535,
    text: 0x2187,
    muted: 0x536F,
    border: 0xB5F7,
    hdr: 0x0268,
    degCol: 0x0268,
    kaabaHalo: 0xFFFF
};

function applyThemePalette(night) {
    TH.isNight = night;
    if (night) {
        TH.bg = 0x08A3;
        TH.modalBg = 0x08E4;
        TH.card = 0x1967;
        TH.dial = 0x1926;
        TH.ring = 0x3ACB;
        TH.text = 0xE77D;
        TH.muted = 0x8D36;
        TH.border = 0x2A2A;
        TH.hdr = 0x034B;
        TH.degCol = C_ACCENT;
        TH.kaabaHalo = C_TAB_TEXT;
    } else {
        TH.bg = 0xCEDB;
        TH.modalBg = 0xEF7E;
        TH.card = 0xFFFF;
        TH.dial = 0xFFFF;
        TH.ring = 0x9535;
        TH.text = 0x2187;
        TH.muted = 0x536F;
        TH.border = 0xB5F7;
        TH.hdr = C_PRIMARY;
        TH.degCol = C_PRIMARY;
        TH.kaabaHalo = C_WHITE;
    }
}

// Packed World Countries & Cities DB (Lazy-parsed)
var CITY_DB =
"Afghanistan|Kabul,34.53,69.17;Kandahar,31.62,65.72;Herat,34.35,62.20;Mazar-i-Sharif,36.71,67.11\n" +
"Albania|Tirana,41.33,19.82;Durres,41.32,19.45\n" +
"Algeria|Algiers,36.75,3.06;Oran,35.70,-0.63;Constantine,36.36,6.61;In Salah,27.20,2.47;Tindouf,27.67,-8.15\n" +
"Andorra|Andorra la Vella,42.51,1.52\n" +
"Angola|Luanda,-8.84,13.23;Huambo,-12.78,15.74\n" +
"Antigua & Barbuda|St. John's,17.12,-61.85\n" +
"Argentina|Buenos Aires,-34.60,-58.38;Cordoba,-31.42,-64.18;Rosario,-32.95,-60.64;Mendoza,-32.89,-68.85\n" +
"Armenia|Yerevan,40.18,44.51\n" +
"Australia|Canberra,-35.28,149.13;Sydney,-33.87,151.21;Melbourne,-37.81,144.96;Brisbane,-27.47,153.03;Perth,-31.95,115.86;Adelaide,-34.93,138.60\n" +
"Austria|Vienna,48.21,16.37;Salzburg,47.80,13.06;Graz,47.07,15.44;Innsbruck,47.27,11.40\n" +
"Azerbaijan|Baku,40.41,49.87;Ganja,40.68,46.36\n" +
"Bahamas|Nassau,25.04,-77.35\n" +
"Bahrain|Manama,26.22,50.59\n" +
"Bangladesh|Dhaka,23.81,90.41;Chittagong,22.36,91.78;Sylhet,24.90,91.87;Khulna,22.85,89.54;Rajshahi,24.37,88.60;Rangpur,25.74,89.25;Barisal,22.70,90.35;Mymensingh,24.75,90.41;Comilla,23.46,91.18\n" +
"Barbados|Bridgetown,13.10,-59.61\n" +
"Belarus|Minsk,53.90,27.57\n" +
"Belgium|Brussels,50.85,4.35;Antwerp,51.22,4.40;Liege,50.63,5.57;Charleroi,50.41,4.44\n" +
"Belize|Belmopan,17.25,-88.77;Belize City,17.50,-88.19\n" +
"Benin|Porto-Novo,6.50,2.63;Cotonou,6.37,2.39\n" +
"Bhutan|Thimphu,27.47,89.64\n" +
"Bolivia|La Paz,-16.50,-68.12;Santa Cruz,-17.78,-63.18\n" +
"Bosnia|Sarajevo,43.86,18.41;Mostar,43.34,17.81\n" +
"Botswana|Gaborone,-24.63,25.92\n" +
"Brazil|Brasilia,-15.79,-47.88;Sao Paulo,-23.55,-46.63;Rio de Janeiro,-22.91,-43.17;Salvador,-12.97,-38.50;Manaus,-3.12,-60.02\n" +
"Brunei|Bandar Seri Begawan,4.90,114.94\n" +
"Bulgaria|Sofia,42.70,23.32;Varna,43.21,27.91;Burgas,42.50,27.46\n" +
"Burkina Faso|Ouagadougou,12.37,-1.52\n" +
"Burundi|Gitega,-3.43,29.93;Bujumbura,-3.38,29.36\n" +
"Cabo Verde|Praia,14.93,-23.51\n" +
"Cambodia|Phnom Penh,11.56,104.93\n" +
"Cameroon|Yaounde,3.85,11.50;Douala,4.05,9.77;Garoua,9.30,13.40\n" +
"Canada|Ottawa,45.42,-75.70;Toronto,43.65,-79.38;Montreal,45.50,-73.57;Vancouver,49.28,-123.12;Calgary,51.04,-114.07\n" +
"Central African Rep|Bangui,4.39,18.56\n" +
"Chad|N'Djamena,12.13,15.05\n" +
"Chile|Santiago,-33.45,-70.67;Valparaiso,-33.05,-71.61;Concepcion,-36.83,-73.05\n" +
"China|Beijing,39.90,116.41;Shanghai,31.23,121.47;Guangzhou,23.13,113.26;Shenzhen,22.54,114.06;Harbin,45.80,126.53;Kunming,25.04,102.72;Lanzhou,36.06,103.83;Urumqi,43.83,87.62\n" +
"Colombia|Bogota,4.71,-74.07;Medellin,6.24,-75.58;Cali,3.45,-76.53;Cartagena,10.39,-75.48\n" +
"Comoros|Moroni,-11.70,43.26\n" +
"Congo (DRC)|Kinshasa,-4.44,15.27;Lubumbashi,-11.69,27.50\n" +
"Congo (Rep)|Brazzaville,-4.27,15.24\n" +
"Costa Rica|San Jose,9.93,-84.09\n" +
"Cote d'Ivoire|Yamoussoukro,6.82,-5.28;Abidjan,5.36,-4.01\n" +
"Croatia|Zagreb,45.81,15.98;Dubrovnik,42.65,18.09\n" +
"Cuba|Havana,23.11,-82.37\n" +
"Cyprus|Nicosia,35.19,33.38\n" +
"Czech Republic|Prague,50.08,14.44;Brno,49.20,16.61;Ostrava,49.82,18.26\n" +
"Denmark|Copenhagen,55.68,12.57;Aarhus,56.16,10.20;Esbjerg,55.47,8.46\n" +
"Djibouti|Djibouti,11.59,43.15\n" +
"Dominica|Roseau,15.30,-61.39\n" +
"Dominican Rep|Santo Domingo,18.49,-69.93\n" +
"Ecuador|Quito,-0.18,-78.47;Guayaquil,-2.19,-79.89\n" +
"Egypt|Cairo,30.04,31.24;Alexandria,31.20,29.92;Aswan,24.09,32.90;Assiut,27.18,31.18;Hurghada,27.26,33.81;Port Said,31.26,32.30\n" +
"El Salvador|San Salvador,13.69,-89.22\n" +
"Equatorial Guinea|Malabo,3.75,8.78\n" +
"Eritrea|Asmara,15.32,38.93\n" +
"Estonia|Tallinn,59.44,24.75\n" +
"Eswatini|Mbabane,-26.31,31.13\n" +
"Ethiopia|Addis Ababa,9.03,38.74;Dire Dawa,9.60,41.86;Gondar,12.60,37.47\n" +
"Fiji|Suva,-18.14,178.44\n" +
"Finland|Helsinki,60.17,24.94;Tampere,61.50,23.76;Ivalo,68.66,27.54\n" +
"France|Paris,48.86,2.35;Marseille,43.30,5.37;Lyon,45.76,4.84;Nice,43.71,7.26;Montpellier,43.61,3.88\n" +
"Gabon|Libreville,0.42,9.47\n" +
"Gambia|Banjul,13.45,-16.58\n" +
"Georgia|Tbilisi,41.72,44.83\n" +
"Germany|Berlin,52.52,13.40;Munich,48.14,11.58;Frankfurt,50.11,8.68;Hamburg,53.55,9.99;Stuttgart,48.78,9.18\n" +
"Ghana|Accra,5.60,-0.19;Kumasi,6.69,-1.62\n" +
"Greece|Athens,37.98,23.73;Thessaloniki,40.64,22.94;Kalamata,37.04,22.11\n" +
"Grenada|St. George's,12.06,-61.75\n" +
"Guatemala|Guatemala City,14.63,-90.51\n" +
"Guinea|Conakry,9.64,-13.58\n" +
"Guinea-Bissau|Bissau,11.88,-15.62\n" +
"Guyana|Georgetown,6.80,-58.16\n" +
"Haiti|Port-au-Prince,18.59,-72.31\n" +
"Honduras|Tegucigalpa,14.07,-87.19\n" +
"Hong Kong|Hong Kong,22.32,114.17\n" +
"Hungary|Budapest,47.50,19.04\n" +
"Iceland|Reykjavik,64.15,-21.94;Keflavik,64.00,-22.56\n" +
"India|Delhi,28.61,77.21;Mumbai,19.08,72.88;Kolkata,22.57,88.36;Bangalore,12.97,77.59;Chennai,13.08,80.27;Hyderabad,17.39,78.49;Ahmedabad,23.02,72.57;Lucknow,26.85,80.95;Srinagar,34.08,74.80\n" +
"Indonesia|Jakarta,-6.21,106.85;Surabaya,-7.25,112.75;Bandung,-6.91,107.61;Medan,3.59,98.67;Makassar,-5.15,119.43;Denpasar,-8.67,115.21\n" +
"Iran|Tehran,35.69,51.39;Mashhad,36.26,59.62;Isfahan,32.65,51.67;Shiraz,29.59,52.58;Yazd,31.90,54.36\n" +
"Iraq|Baghdad,33.31,44.37;Basra,30.51,47.78;Mosul,36.34,43.13;Najaf,32.00,44.33;Karbala,32.62,44.02\n" +
"Ireland|Dublin,53.35,-6.26;Cork,51.90,-8.48;Shannon,52.71,-8.87\n" +
"Italy|Rome,41.90,12.50;Milan,45.46,9.19;Naples,40.85,14.27\n" +
"Jamaica|Kingston,18.02,-76.81\n" +
"Japan|Tokyo,35.68,139.65;Osaka,34.69,135.50;Kyoto,35.01,135.77;Nagasaki,32.75,129.88;Sapporo,43.06,141.35\n" +
"Jordan|Amman,31.95,35.93;Zarqa,32.07,36.09;Petra,30.33,35.44\n" +
"Kazakhstan|Astana,51.17,71.47;Almaty,43.22,76.85\n" +
"Kenya|Nairobi,-1.29,36.82;Mombasa,-4.04,39.67;Kisumu,-0.09,34.77\n" +
"Kiribati|Tarawa,1.33,172.98\n" +
"Kosovo|Pristina,42.66,21.17\n" +
"Kuwait|Kuwait City,29.38,47.98;Al Jahra,29.34,47.66\n" +
"Kyrgyzstan|Bishkek,42.87,74.57\n" +
"Laos|Vientiane,17.97,102.63\n" +
"Latvia|Riga,56.95,24.11\n" +
"Lebanon|Beirut,33.89,35.50;Tripoli,34.44,35.85\n" +
"Lesotho|Maseru,-29.32,27.48\n" +
"Liberia|Monrovia,6.32,-10.80\n" +
"Libya|Tripoli,32.89,13.19;Benghazi,32.12,20.09;Tobruk,32.08,23.98\n" +
"Liechtenstein|Vaduz,47.14,9.52\n" +
"Lithuania|Vilnius,54.69,25.28\n" +
"Luxembourg|Luxembourg,49.61,6.13\n" +
"Madagascar|Antananarivo,-18.88,47.51\n" +
"Malawi|Lilongwe,-13.96,33.77\n" +
"Malaysia|Kuala Lumpur,3.14,101.69;Penang,5.41,100.33;Johor Bahru,1.49,103.74;Kuching,1.55,110.36;Kota Kinabalu,5.98,116.07\n" +
"Maldives|Male,4.18,73.51\n" +
"Mali|Bamako,12.64,-8.00;Mopti,14.49,-4.18\n" +
"Malta|Valletta,35.90,14.51\n" +
"Marshall Islands|Majuro,7.09,171.38\n" +
"Mauritania|Nouakchott,18.07,-15.96;Nouadhibou,20.93,-17.03\n" +
"Mauritius|Port Louis,-20.16,57.50\n" +
"Mexico|Mexico City,19.43,-99.13;Guadalajara,20.66,-103.35;Monterrey,25.69,-100.32;Cancun,21.16,-86.85\n" +
"Micronesia|Palikir,6.92,158.16\n" +
"Moldova|Chisinau,47.01,28.86\n" +
"Monaco|Monaco,43.74,7.42\n" +
"Mongolia|Ulaanbaatar,47.89,106.91\n" +
"Montenegro|Podgorica,42.44,19.26\n" +
"Morocco|Rabat,34.02,-6.84;Casablanca,33.57,-7.59;Marrakech,31.63,-7.98;Fes,34.02,-5.01\n" +
"Mozambique|Maputo,-25.97,32.57\n" +
"Myanmar|Naypyidaw,19.76,96.08;Yangon,16.87,96.20;Mandalay,21.96,96.09\n" +
"Namibia|Windhoek,-22.56,17.07\n" +
"Nauru|Yaren,-0.55,166.92\n" +
"Nepal|Kathmandu,27.72,85.32;Pokhara,28.21,83.99\n" +
"Netherlands|Amsterdam,52.37,4.90;Rotterdam,51.92,4.48\n" +
"New Zealand|Wellington,-41.29,174.78;Auckland,-36.85,174.76;Christchurch,-43.53,172.64\n" +
"Nicaragua|Managua,12.11,-86.24\n" +
"Niger|Niamey,13.51,2.13\n" +
"Nigeria|Abuja,9.08,7.40;Lagos,6.52,3.38;Kano,12.00,8.59\n" +
"North Korea|Pyongyang,39.04,125.76\n" +
"North Macedonia|Skopje,42.00,21.43\n" +
"Norway|Oslo,59.91,10.75;Bergen,60.39,5.32;Tromso,69.65,18.96\n" +
"Oman|Muscat,23.59,58.41;Salalah,17.02,54.09\n" +
"Pakistan|Islamabad,33.68,73.05;Karachi,24.86,67.00;Lahore,31.52,74.36;Peshawar,34.02,71.52;Quetta,30.18,66.97\n" +
"Palau|Ngerulmud,7.50,134.62\n" +
"Palestine|Jerusalem,31.77,35.21;Gaza,31.50,34.47;Nablus,32.22,35.25;Hebron,31.53,35.10\n" +
"Panama|Panama City,8.98,-79.52\n" +
"Papua New Guinea|Port Moresby,-9.44,147.18\n" +
"Paraguay|Asuncion,-25.26,-57.58\n" +
"Peru|Lima,-12.05,-77.04;Cusco,-13.53,-71.97;Arequipa,-16.41,-71.54\n" +
"Philippines|Manila,14.60,120.98;Davao,7.19,125.46;Cebu City,10.32,123.89\n" +
"Poland|Warsaw,52.23,21.01;Krakow,50.06,19.94;Gdansk,54.35,18.65\n" +
"Portugal|Lisbon,38.72,-9.14;Porto,41.16,-8.63\n" +
"Qatar|Doha,25.29,51.53;Al Khor,25.68,51.50\n" +
"Romania|Bucharest,44.43,26.10;Cluj,46.77,23.62\n" +
"Russia|Moscow,55.76,37.62;St. Petersburg,59.93,30.36;Kazan,55.80,49.12;Novosibirsk,55.01,82.93\n" +
"Rwanda|Kigali,-1.94,30.06\n" +
"Saint Kitts & Nevis|Basseterre,17.30,-62.72\n" +
"Saint Lucia|Castries,14.01,-60.99\n" +
"Saint Vincent|Kingstown,13.16,-61.22\n" +
"Samoa|Apia,-13.85,-171.75\n" +
"San Marino|San Marino,43.94,12.46\n" +
"Sao Tome|Sao Tome,0.34,6.73\n" +
"Saudi Arabia|Makkah,21.42,39.83;Madinah,24.47,39.61;Riyadh,24.71,46.68;Jeddah,21.49,39.19;Dammam,26.42,50.09;Abha,18.22,42.51\n" +
"Senegal|Dakar,14.72,-17.47\n" +
"Serbia|Belgrade,44.79,20.45\n" +
"Seychelles|Victoria,-4.62,55.45\n" +
"Sierra Leone|Freetown,8.48,-13.23\n" +
"Singapore|Singapore,1.35,103.82\n" +
"Slovakia|Bratislava,48.15,17.11\n" +
"Slovenia|Ljubljana,46.06,14.51\n" +
"Solomon Islands|Honiara,-9.43,159.97\n" +
"Somalia|Mogadishu,2.05,45.32;Hargeisa,9.56,44.06\n" +
"South Africa|Pretoria,-25.75,28.23;Johannesburg,-26.20,28.05;Cape Town,-33.92,18.42;Durban,-29.86,31.02\n" +
"South Korea|Seoul,37.57,126.98;Busan,35.18,129.08\n" +
"South Sudan|Juba,4.86,31.57\n" +
"Spain|Madrid,40.42,-3.70;Barcelona,41.39,2.17;Seville,37.39,-5.98\n" +
"Sri Lanka|Colombo,6.93,79.86;Kandy,7.29,80.63;Jaffna,9.66,80.03\n" +
"Sudan|Khartoum,15.50,32.56;Port Sudan,19.62,37.22\n" +
"Suriname|Paramaribo,5.85,-55.20\n" +
"Sweden|Stockholm,59.33,18.07;Gothenburg,57.71,11.97\n" +
"Switzerland|Bern,46.95,7.45;Zurich,47.38,8.54;Geneva,46.20,6.14\n" +
"Syria|Damascus,33.51,36.28;Aleppo,36.20,37.13;Homs,34.73,36.71\n" +
"Taiwan|Taipei,25.03,121.57;Kaohsiung,22.63,120.30\n" +
"Tajikistan|Dushanbe,38.56,68.79\n" +
"Tanzania|Dodoma,-6.16,35.75;Dar es Salaam,-6.79,39.21;Zanzibar,-6.17,39.20\n" +
"Thailand|Bangkok,13.76,100.50;Chiang Mai,18.79,98.99;Phuket,7.88,98.39\n" +
"Timor-Leste|Dili,-8.56,125.57\n" +
"Togo|Lome,6.14,1.22\n" +
"Tonga|Nuku'alofa,-21.14,-175.20\n" +
"Trinidad & Tobago|Port of Spain,10.66,-61.51\n" +
"Tunisia|Tunis,36.81,10.18;Sfax,34.74,10.76;Bizerte,37.27,9.87\n" +
"Turkey|Ankara,39.93,32.86;Istanbul,41.01,28.98;Izmir,38.42,27.14;Konya,37.87,32.49\n" +
"Turkmenistan|Ashgabat,37.96,58.33\n" +
"Tuvalu|Funafuti,-8.52,179.20\n" +
"UAE|Abu Dhabi,24.45,54.38;Dubai,25.20,55.27;Sharjah,25.35,55.42;Fujairah,25.13,56.33\n" +
"Uganda|Kampala,0.35,32.58\n" +
"UK|London,51.51,-0.13;Manchester,53.48,-2.24;Birmingham,52.49,-1.89;Liverpool,53.41,-2.99;Edinburgh,55.95,-3.19\n" +
"Ukraine|Kyiv,50.45,30.52;Lviv,49.84,24.03;Odesa,46.48,30.72;Kharkiv,49.99,36.23\n" +
"Uruguay|Montevideo,-34.90,-56.16\n" +
"USA|Washington DC,38.91,-77.04;New York,40.71,-74.01;Los Angeles,34.05,-118.24;Chicago,41.88,-87.63;Houston,29.76,-95.37;Miami,25.76,-80.19;San Francisco,37.77,-122.42\n" +
"Uzbekistan|Tashkent,41.30,69.24;Samarkand,39.65,66.96;Bukhara,39.77,64.42\n" +
"Vanuatu|Port Vila,-17.73,168.32\n" +
"Vatican City|Vatican,41.90,12.45\n" +
"Venezuela|Caracas,10.48,-66.90;Maracaibo,10.65,-71.61\n" +
"Vietnam|Hanoi,21.03,105.83;Ho Chi Minh,10.82,106.63\n" +
"Yemen|Sanaa,15.37,44.19;Aden,12.79,45.02;Hodeida,14.80,42.95\n" +
"Zambia|Lusaka,-15.39,28.32\n" +
"Zimbabwe|Harare,-17.83,31.05;Bulawayo,-20.13,28.63";

var COUNTRIES = [];
var C_START = [];
var C_END = [];
var CUR_CITIES = [];

function initCountryIndex() {
    var pos = 0, len = CITY_DB.length;
    while (pos < len) {
        var pipe = CITY_DB.indexOf("|", pos);
        if (pipe === -1) break;
        var nl = CITY_DB.indexOf("\n", pipe);
        if (nl === -1) nl = len;
        COUNTRIES.push(CITY_DB.substring(pos, pipe));
        C_START.push(pipe + 1);
        C_END.push(nl);
        pos = nl + 1;
    }
}

function loadCitiesForCountry(cIdx) {
    CUR_CITIES = [];
    if (cIdx < 0 || cIdx >= COUNTRIES.length) return;
    var chunk = CITY_DB.substring(C_START[cIdx], C_END[cIdx]);
    var parts = chunk.split(";");
    for (var i = 0; i < parts.length; i++) {
        var f = parts[i].split(",");
        if (f.length >= 3) {
            CUR_CITIES.push({ name: f[0], lat: parseFloat(f[1]), lng: parseFloat(f[2]) });
        }
    }
}

function findCountryIndex(name) {
    for (var i = 0; i < COUNTRIES.length; i++) {
        if (COUNTRIES[i] === name) return i;
    }
    return 0;
}

var KAABA_LAT = 21.422487;
var KAABA_LNG = 39.826206;
var RAD = Math.PI / 180.0;
var DEG = 180.0 / Math.PI;
var CFG_FILE = "qibla_cfg.json";

var STATE = {
    screen: "tip",
    overlay: null,
    focusIndex: 0,
    modalMode: "country",
    modalCursor: 0,
    modalScroll: 0,
    countryIdx: 0,
    cityIdx: 0,
    lat: 23.81,
    lng: 90.41,
    locationName: "Dhaka",
    locMode: "city",
    gpsScanning: false,
    statusMsg: "",
    sunMode: true,
    themeMode: "auto",   // "auto" | "day" | "night"
    timeOffsetMs: 0,
    editField: 0,
    editLatStr: "23.81",
    editLngStr: "90.41",
    editErr: "",
    tYear: 2026,
    tMonth: 12,
    tDay: 11,
    tHour: 12,
    tMin: 0
};

// --- Helpers ---
function getNowDate() {
    return new Date((new Date()).getTime() + STATE.timeOffsetMs);
}

function isClockValid() {
    return getNowDate().getUTCFullYear() >= 2024;
}

function pad2(n) {
    return (n < 10 ? "0" : "") + n;
}

function drawBoxOutline(x, y, w, h, color) {
    System.fillRect(x, y, w, 1, color);
    System.fillRect(x, y + h - 1, w, 1, color);
    System.fillRect(x, y, 1, h, color);
    System.fillRect(x + w - 1, y, 1, h, color);
}

function fillTri(x0, y0, x1, y1, x2, y2, color) {
    var tx, ty;
    if (y0 > y1) { tx = x0; x0 = x1; x1 = tx; ty = y0; y0 = y1; y1 = ty; }
    if (y1 > y2) { tx = x1; x1 = x2; x2 = tx; ty = y1; y1 = y2; y2 = ty; }
    if (y0 > y1) { tx = x0; x0 = x1; x1 = tx; ty = y0; y0 = y1; y1 = ty; }
    if (y0 === y2) return;
    var totalH = y2 - y0;
    for (var y = y0; y <= y2; y++) {
        var secondHalf = (y > y1) || (y1 === y0);
        var segH = secondHalf ? (y2 - y1) : (y1 - y0);
        if (segH === 0) segH = 1;
        var alpha = (y - y0) / totalH;
        var beta = secondHalf ? ((y - y1) / segH) : ((y - y0) / segH);
        var ax = Math.round(x0 + (x2 - x0) * alpha);
        var bx = secondHalf ? Math.round(x1 + (x2 - x1) * beta) : Math.round(x0 + (x1 - x0) * beta);
        System.drawLine(ax, y, bx, y, color);
    }
}

var SEG_MAP = [
    [1,1,1,1,1,1,0], [0,1,1,0,0,0,0], [1,1,0,1,1,0,1], [1,1,1,1,0,0,1], [0,1,1,0,0,1,1],
    [1,0,1,1,0,1,1], [1,0,1,1,1,1,1], [1,1,1,0,0,0,0], [1,1,1,1,1,1,1], [1,1,1,1,0,1,1]
];

function drawSevenSegDigit(d, x, y, w, h, t, color) {
    var seg = SEG_MAP[d];
    var half = Math.floor(h / 2);
    if (seg[0]) System.fillRect(x + t, y, w - 2 * t, t, color);
    if (seg[1]) System.fillRect(x + w - t, y + t, t, half - t, color);
    if (seg[2]) System.fillRect(x + w - t, y + half + 1, t, h - half - t - 1, color);
    if (seg[3]) System.fillRect(x + t, y + h - t, w - 2 * t, t, color);
    if (seg[4]) System.fillRect(x, y + half + 1, t, h - half - t - 1, color);
    if (seg[5]) System.fillRect(x, y + t, t, half - t, color);
    if (seg[6]) System.fillRect(x + t, y + half - Math.floor(t / 2), w - 2 * t, t, color);
}

function drawBigDegrees(num, cx, y, color) {
    var str = String(num);
    var dw = IS_TINY ? 10 : 13;
    var dh = IS_TINY ? 16 : 22;
    var t  = IS_TINY ? 2 : 3;
    var gap = 3;
    var totalW = str.length * (dw + gap) + 5;
    var sx = Math.floor(cx - totalW / 2);
    for (var i = 0; i < str.length; i++) {
        var digit = parseInt(str.charAt(i), 10);
        if (!isNaN(digit)) drawSevenSegDigit(digit, sx + i * (dw + gap), y, dw, dh, t, color);
    }
    var degX = sx + str.length * (dw + gap) + 2;
    System.drawCircle(degX, y + 3, 2, color);
}

function drawSunIcon(cx, cy, r) {
    var ray = IS_TINY ? 2 : 4;
    for (var a = 0; a < 360; a += 45) {
        var rad = a * RAD;
        var x0 = cx + Math.round(Math.sin(rad) * (r - 1));
        var y0 = cy - Math.round(Math.cos(rad) * (r - 1));
        var x1 = cx + Math.round(Math.sin(rad) * (r + ray));
        var y1 = cy - Math.round(Math.cos(rad) * (r + ray));
        System.drawLine(x0, y0, x1, y1, C_SUN_NEED);
    }
    System.fillCircle(cx, cy, r, C_ACCENT);
    System.drawCircle(cx, cy, r, C_SUN_NEED);
}

function drawMoonIcon(cx, cy, r, bgCol) {
    System.fillCircle(cx, cy, r, C_ACCENT);
    System.fillCircle(cx + Math.max(2, Math.floor(r * 0.5)), cy - 1, Math.max(1, r - 1), bgCol);
}

function drawKaabaIcon(cx, cy, size) {
    var half = Math.floor(size / 2);
    var x = cx - half;
    var y = cy - half;
    System.fillRect(x - 1, y - 1, size + 2, size + 2, TH.kaabaHalo);
    System.fillRect(x, y, size, size, C_BLACK);
    drawBoxOutline(x, y, size, size, TH.text);
    System.fillRect(x + 1, y + Math.max(1, Math.floor(size * 0.25)), size - 2, (size <= 8 ? 1 : 2), C_ACCENT);
    System.fillRect(cx - 1, y + Math.floor(size * 0.55), 2, Math.max(2, Math.floor(size * 0.35)), C_ACCENT);
}

// --- Persistence ---
function loadSavedState() {
    STATE.countryIdx = findCountryIndex("Bangladesh");
    STATE.cityIdx = 0;
    try {
        if (typeof FS !== "undefined" && FS && typeof FS.exists === "function" && FS.exists(CFG_FILE)) {
            if (typeof FS.readTextFile === "function") {
                var raw = FS.readTextFile(CFG_FILE);
                if (raw) {
                    var p = JSON.parse(raw);
                    if (typeof p.cName === "string") STATE.countryIdx = findCountryIndex(p.cName);
                    if (p.thm === "auto" || p.thm === "day" || p.thm === "night") STATE.themeMode = p.thm;
                    loadCitiesForCountry(STATE.countryIdx);
                    if (typeof p.ct === "number" && p.ct >= 0 && p.ct < CUR_CITIES.length) STATE.cityIdx = p.ct;
                    if (p.mode === "custom" && typeof p.lat === "number" && typeof p.lng === "number") {
                        STATE.locMode = "custom";
                        STATE.lat = p.lat;
                        STATE.lng = p.lng;
                        STATE.locationName = "Custom";
                        STATE.editLatStr = String(p.lat);
                        STATE.editLngStr = String(p.lng);
                        return;
                    }
                }
            }
        }
    } catch (e) {}
    loadCitiesForCountry(STATE.countryIdx);
    updateCoordinatesFromCity();
}

function saveState() {
    try {
        if (typeof FS !== "undefined" && FS && typeof FS.writeTextFile === "function") {
            FS.writeTextFile(CFG_FILE, JSON.stringify({
                cName: COUNTRIES[STATE.countryIdx],
                ct: STATE.cityIdx,
                mode: STATE.locMode,
                lat: STATE.lat,
                lng: STATE.lng,
                thm: STATE.themeMode
            }));
        }
    } catch (e) {}
}

function updateCoordinatesFromCity() {
    if (CUR_CITIES.length === 0) return;
    if (STATE.cityIdx >= CUR_CITIES.length) STATE.cityIdx = 0;
    var ct = CUR_CITIES[STATE.cityIdx];
    STATE.lat = Math.round(ct.lat * 1000) / 1000;
    STATE.lng = Math.round(ct.lng * 1000) / 1000;
    STATE.locationName = ct.name;
    STATE.locMode = "city";
    STATE.editLatStr = String(STATE.lat);
    STATE.editLngStr = String(STATE.lng);
}

// --- Astronomy & Day/Night Calculation ---
function calcQibla(lat, lng) {
    var phiK = KAABA_LAT * RAD;
    var lambdaK = KAABA_LNG * RAD;
    var phi = lat * RAD;
    var lambda = lng * RAD;
    var y = Math.sin(lambdaK - lambda);
    var x = Math.cos(phi) * Math.tan(phiK) - Math.sin(phi) * Math.cos(lambdaK - lambda);
    return (Math.atan2(y, x) * DEG + 360) % 360;
}

function calcSunPos(lat, lng) {
    var now = getNowDate();
    var day = now.getUTCDate();
    var month = now.getUTCMonth() + 1;
    var year = now.getUTCFullYear();
    var hour = now.getUTCHours() + now.getUTCMinutes() / 60 + now.getUTCSeconds() / 3600;

    var jd = 367 * year - Math.floor(7 * (year + Math.floor((month + 9) / 12)) / 4) + Math.floor(275 * month / 9) + day + 1721013.5 + hour / 24;
    var n = jd - 2451545.0;

    var L = 280.460 + 0.9856474 * n;
    var g = 357.528 + 0.9856003 * n;
    var lambda = L + 1.915 * Math.sin(g * RAD) + 0.020 * Math.sin(2 * g * RAD);
    var epsilon = 23.439 - 0.0000004 * n;

    var alpha = Math.atan2(Math.cos(epsilon * RAD) * Math.sin(lambda * RAD), Math.cos(lambda * RAD)) * DEG;
    var delta = Math.asin(Math.sin(epsilon * RAD) * Math.sin(lambda * RAD)) * DEG;

    var GAST = 6.6974243242 + 0.0657098283 * n + hour;
    var LMST = (GAST * 15 + lng) % 360;
    var H = (LMST - alpha) * RAD;

    var phi = lat * RAD;
    var del = delta * RAD;
    var y = -Math.sin(H);
    var x = Math.tan(del) * Math.cos(phi) - Math.sin(phi) * Math.cos(H);
    var az = (Math.atan2(y, x) * DEG + 360) % 360;

    var sinAlt = Math.sin(phi) * Math.sin(del) + Math.cos(phi) * Math.cos(del) * Math.cos(H);
    if (sinAlt > 1) sinAlt = 1;
    if (sinAlt < -1) sinAlt = -1;
    var alt = Math.asin(sinAlt) * DEG;

    return { az: az, alt: alt };
}

function isAstronomicalDay(sunPos) {
    if (!isClockValid()) return true;
    return sunPos.alt > -0.833;
}

function cycleThemeMode() {
    if (STATE.themeMode === "auto") STATE.themeMode = "day";
    else if (STATE.themeMode === "day") STATE.themeMode = "night";
    else STATE.themeMode = "auto";
    saveState();
}

// --- Safe GPS ---
function triggerGPS() {
    if (typeof GPS === "undefined" || !GPS) { STATE.statusMsg = "GPS Not Supported"; return; }
    try {
        if (typeof GPS.isAvailable === "function" && !GPS.isAvailable()) { STATE.statusMsg = "No GPS Hardware"; return; }
        if (typeof GPS.requestPermission === "function") GPS.requestPermission();
        if (typeof GPS.isEnabled === "function" && !GPS.isEnabled() && typeof GPS.enable === "function") GPS.enable();
        if (typeof GPS.start === "function") GPS.start();
        STATE.gpsScanning = true;
        STATE.statusMsg = "Scanning GPS...";
    } catch (e) {
        STATE.gpsScanning = false;
        STATE.statusMsg = "GPS Error";
    }
}

function pollGPS() {
    if (!STATE.gpsScanning || typeof GPS === "undefined" || !GPS) return false;
    try {
        var fixed = (typeof GPS.hasFix === "function") ? GPS.hasFix() : false;
        if (fixed && typeof GPS.getLocation === "function") {
            var loc = GPS.getLocation();
            if (loc) {
                var glat = (loc.lat !== undefined) ? loc.lat : loc.latitude;
                var glng = (loc.lng !== undefined) ? loc.lng : loc.longitude;
                if (typeof glat === "number" && typeof glng === "number") {
                    STATE.gpsScanning = false;
                    STATE.locMode = "gps";
                    STATE.lat = Math.round(glat * 1000) / 1000;
                    STATE.lng = Math.round(glng * 1000) / 1000;
                    STATE.locationName = "GPS";
                    STATE.statusMsg = "GPS Locked!";
                    if (typeof GPS.syncSystemTime === "function") {
                        try { GPS.syncSystemTime(); STATE.timeOffsetMs = 0; } catch (e2) {}
                    }
                    STATE.screen = "compass";
                    return true;
                }
            }
        }
    } catch (e) {
        STATE.gpsScanning = false;
        STATE.statusMsg = "GPS Error";
        return true;
    }
    return false;
}

// --- Screen 0: Tip Screen ---
function drawTipScreen(oy) {
    var skyCol = TH.isNight ? 0x08A4 : C_SKY;
    var sandCol = TH.isNight ? 0x1105 : C_SAND;
    var tipTextCol = TH.isNight ? TH.text : C_TEXT;

    if (IS_TINY) {
        System.fillRect(0, oy, SW, 18, TH.hdr);
        System.setTextColor(C_WHITE, TH.hdr);
        System.drawString("Qibla Sun Guide", 70, 5 + oy, 1);

        System.fillRect(0, 18 + oy, 84, SH - 40, skyCol);
        System.fillRect(84, 18 + oy, SW - 84, SH - 40, sandCol);

        if (TH.isNight) {
            drawMoonIcon(42, 34 + oy, 6, skyCol);
        } else {
            System.fillCircle(42, 34 + oy, 10, C_SUN_RING);
            drawSunIcon(42, 34 + oy, 5);
        }
        for (var dy = 45; dy < 56; dy += 4) System.fillRect(41, dy + oy, 2, 2, C_ORANGE);

        System.fillCircle(42, 82 + oy, 20, TH.dial);
        System.drawCircle(42, 82 + oy, 20, TH.hdr);
        drawSunIcon(42, 67 + oy, 3);
        System.drawLine(42, 82 + oy, 54, 75 + oy, C_PRIMARY);
        drawKaabaIcon(57, 73 + oy, 8);

        var lines = ["1. Set GPS/City/Coords", "2. Point Sun icon at Sun", "3. Kaaba icon = Qibla!"];
        for (var i = 0; i < 3; i++) {
            System.setTextColor(tipTextCol, sandCol);
            System.drawString(lines[i], 90, 32 + i * 22 + oy, 1);
        }

        System.fillRect(0, SH - 22 + oy, SW, 22, TH.hdr);
        System.setTextColor(C_ACCENT, TH.hdr);
        System.drawString("START  >", 96, SH - 15 + oy, 1);
        return;
    }

    var skyH = Math.floor(SH * 0.45);
    System.fillRect(0, oy, SW, skyH, skyCol);
    System.fillRect(0, skyH + oy, SW, SH - skyH - 28, sandCol);

    var cx = Math.floor(SW / 2);
    var sunY = Math.floor(skyH * 0.36);
    if (TH.isNight) {
        drawMoonIcon(cx, sunY + oy, 11, skyCol);
    } else {
        System.fillCircle(cx, sunY + oy, 20, C_SUN_RING);
        drawSunIcon(cx, sunY + oy, 11);
    }

    for (var dy2 = sunY + 18; dy2 < skyH + 12; dy2 += 6) System.fillRect(cx - 1, dy2 + oy, 2, 3, C_ORANGE);

    var miniCY = skyH + 26;
    System.fillCircle(cx, miniCY + oy, 17, TH.dial);
    System.drawCircle(cx, miniCY + oy, 17, TH.hdr);
    drawSunIcon(cx, miniCY - 12 + oy, 4);
    System.drawLine(cx, miniCY + oy, cx + 10, miniCY - 4 + oy, C_PRIMARY);
    drawKaabaIcon(cx + 14, miniCY - 6 + oy, 9);

    var cardY = skyH + 50;
    var lines2 = ["1. Set location (GPS/List/Coords)", "2. Point Sun icon at real Sun", "3. Follow Kaaba icon for Qibla"];
    for (var j = 0; j < 3; j++) {
        System.setTextColor(tipTextCol, sandCol);
        System.drawString(lines2[j], Math.max(6, cx - Math.floor(lines2[j].length * 3)), cardY + j * 14 + oy, 1);
    }

    System.fillRect(0, oy, SW, 22, TH.hdr);
    System.setTextColor(C_WHITE, TH.hdr);
    System.drawString("Qibla Guide", cx - 40, 4 + oy, 2);

    System.fillRect(0, SH - 28 + oy, SW, 28, TH.hdr);
    System.setTextColor(C_ACCENT, TH.hdr);
    System.drawString("START  >", cx - 32, SH - 21 + oy, 2);
}

// --- Screen 1: Location & Time Setup ---
function getLocButtons() {
    if (IS_TINY) {
        var w3 = 72, w2 = 112;
        return [
            { x: 6, y: 31, w: w3, h: 24 },
            { x: 82, y: 31, w: w3 + 2, h: 24 },
            { x: 160, y: 31, w: w3 + 2, h: 24 },
            { x: 6, y: 59, w: w2, h: 24 },
            { x: 122, y: 59, w: w2, h: 24 },
            { x: 6, y: 87, w: 228, h: 25 }
        ];
    }
    var top = 26, bot = SH - 30, avail = bot - top - 18, gap = 4;
    var rowH = Math.min(36, Math.floor((avail - gap * 3) / 4));
    var y0 = top + 18;
    var halfW = Math.floor((SW - 24) / 2);
    return [
        { x: 10, y: y0, w: halfW, h: rowH },
        { x: 14 + halfW, y: y0, w: SW - 24 - halfW, h: rowH },
        { x: 10, y: y0 + 2 * (rowH + gap), w: SW - 20, h: rowH },
        { x: 10, y: y0 + rowH + gap, w: halfW, h: rowH },
        { x: 14 + halfW, y: y0 + rowH + gap, w: SW - 24 - halfW, h: rowH },
        { x: 10, y: y0 + 3 * (rowH + gap) + 2, w: SW - 20, h: rowH + 2 }
    ];
}

function drawLocationScreen(oy) {
    var hdrH = IS_TINY ? 18 : 24;
    System.fillRect(0, oy, SW, hdrH, TH.hdr);
    System.setTextColor(C_WHITE, TH.hdr);
    System.drawString("Set Location", Math.floor(SW / 2) - 36, (IS_TINY ? 5 : 8) + oy, 1);

    var info = STATE.statusMsg ? STATE.statusMsg : (STATE.locationName + " (" + STATE.lat.toFixed(2) + ", " + STATE.lng.toFixed(2) + ")");
    System.setTextColor(STATE.gpsScanning ? C_ORANGE : TH.degCol, TH.bg);
    System.drawString(info, 8, (IS_TINY ? 20 : 29) + oy, 1);

    var btns = getLocButtons();
    var clkOk = isClockValid();
    var now = getNowDate();
    var timeLbl = clkOk ? ("UTC " + pad2(now.getUTCHours()) + ":" + pad2(now.getUTCMinutes())) : "Set Time!";
    var cStr = COUNTRIES[STATE.countryIdx] || "";
    var ctStr = (CUR_CITIES[STATE.cityIdx] ? CUR_CITIES[STATE.cityIdx].name : "");

    var labels = IS_TINY ? [
        "Auto GPS",
        timeLbl,
        "Custom",
        "Ctry: " + cStr.substring(0, 10),
        "City: " + ctStr.substring(0, 10),
        "POINT TO SUN & FIND QIBLA >"
    ] : [
        "Auto GPS",
        timeLbl,
        "Custom Lat/Lng: " + STATE.lat.toFixed(2) + ", " + STATE.lng.toFixed(2),
        "Ctry: " + cStr.substring(0, 11),
        "City: " + ctStr.substring(0, 11),
        "POINT TO SUN & FIND QIBLA >"
    ];

    for (var i = 0; i < btns.length; i++) {
        var r = btns[i];
        var isFoc = (STATE.focusIndex === i);
        var bg = TH.card, fg = TH.text, bd = TH.border;
        if (i === 5) {
            bg = isFoc ? C_FOCUS : TH.hdr;
            fg = C_ACCENT;
            bd = TH.hdr;
        } else if (i === 1 && !clkOk) {
            bg = isFoc ? C_FOCUS : C_RED;
            fg = C_WHITE;
            bd = C_RED;
        } else if (isFoc) {
            bg = C_FOCUS;
            fg = C_WHITE;
            bd = C_FOCUS;
        }
        System.fillRect(r.x, r.y + oy, r.w, r.h, bg);
        drawBoxOutline(r.x, r.y + oy, r.w, r.h, bd);
        System.setTextColor(fg, bg);
        var ty = r.y + Math.floor((r.h - 8) / 2) + oy;
        var tx = r.x + Math.max(3, Math.floor((r.w - labels[i].length * 6) / 2));
        System.drawString(labels[i], tx, ty, 1);
    }

    var fH = IS_TINY ? 19 : 24;
    System.fillRect(0, SH - fH + oy, SW, fH, C_BAR);
    System.setTextColor(C_WHITE, C_BAR);
    System.drawString("< Tip", 6, SH - fH + 6 + oy, 1);
    System.setTextColor(C_ACCENT, C_BAR);
    var tLbl = "Thm:" + STATE.themeMode.toUpperCase();
    System.drawString(tLbl, SW - tLbl.length * 6 - 6, SH - fH + 6 + oy, 1);
}

// --- Screen 2: Sun-Aligned Qibla Compass Wheel ---
function drawCompassWheel(cx, cy, r, sunAz, qiblaDeg, oy) {
    var ringColor = STATE.sunMode ? (TH.isNight ? C_ACCENT : C_SUN_RING) : TH.ring;
    System.fillCircle(cx, cy + oy, r, TH.dial);
    System.drawCircle(cx, cy + oy, r, ringColor);
    System.drawCircle(cx, cy + oy, r - 1, ringColor);

    var baseRot = STATE.sunMode ? (-sunAz) : 0;
    for (var deg = 0; deg < 360; deg += 10) {
        var a = (deg + baseRot) * RAD;
        var sinA = Math.sin(a);
        var cosA = Math.cos(a);
        var outerR = r - 2;
        var tickLen = IS_TINY
            ? ((deg % 90 === 0) ? 6 : ((deg % 30 === 0) ? 4 : 2))
            : ((deg % 90 === 0) ? 9 : ((deg % 30 === 0) ? 6 : 3));
        var innerR = outerR - tickLen;
        var col = (deg === 0) ? C_RED : ((deg % 30 === 0) ? TH.text : TH.ring);
        System.drawLine(
            cx + Math.round(sinA * innerR), cy - Math.round(cosA * innerR) + oy,
            cx + Math.round(sinA * outerR), cy - Math.round(cosA * outerR) + oy,
            col
        );
    }

    var cards = [
        { lbl: "N", ang: 0,   col: C_RED },
        { lbl: "E", ang: 90,  col: TH.muted },
        { lbl: "S", ang: 180, col: TH.muted },
        { lbl: "W", ang: 270, col: TH.muted }
    ];
    var cardR = r - (IS_TINY ? 11 : 17);
    for (var c = 0; c < 4; c++) {
        var ca = ((cards[c].ang + baseRot) % 360 + 360) % 360;
        if (STATE.sunMode && (ca < 20 || ca > 340)) continue;
        var lx = cx + Math.round(Math.sin(ca * RAD) * cardR) - 3;
        var ly = cy - Math.round(Math.cos(ca * RAD) * cardR) - 4;
        System.setTextColor(cards[c].col, TH.dial);
        System.drawString(cards[c].lbl, lx, ly + oy, 1);
    }

    if (STATE.sunMode) {
        drawSunIcon(cx, cy - r + (IS_TINY ? 9 : 14) + oy, IS_TINY ? 4 : 6);
    } else {
        System.setTextColor(C_RED, TH.dial);
        System.drawString("N", cx - 3, cy - r + (IS_TINY ? 8 : 12) + oy, 1);
    }

    var needleAng = STATE.sunMode ? (qiblaDeg - sunAz) : qiblaDeg;
    while (needleAng > 180) needleAng -= 360;
    while (needleAng < -180) needleAng += 360;

    var nRad = needleAng * RAD;
    var nSin = Math.sin(nRad);
    var nCos = Math.cos(nRad);

    var kaabaR = r - (IS_TINY ? 15 : 24);
    var kx = cx + Math.round(nSin * kaabaR);
    var ky = cy - Math.round(nCos * kaabaR);

    var shaftR = kaabaR - (IS_TINY ? 6 : 10);
    var sx = cx + Math.round(nSin * shaftR);
    var sy = cy - Math.round(nCos * shaftR);

    var nCol = TH.isNight ? C_TAB_TEXT : C_PRIMARY;
    for (var k = -1; k <= 1; k++) {
        var ox = Math.round(nCos * k);
        var oy2 = Math.round(nSin * k);
        System.drawLine(cx + ox, cy + oy2 + oy, sx + ox, sy + oy2 + oy, nCol);
    }

    var tipR = kaabaR - (IS_TINY ? 2 : 4);
    var tx = cx + Math.round(nSin * tipR);
    var ty = cy - Math.round(nCos * tipR);
    var wx = Math.round(nCos * (IS_TINY ? 4 : 5));
    var wy = Math.round(nSin * (IS_TINY ? 4 : 5));
    fillTri(tx, ty + oy, sx - wx, sy - wy + oy, sx + wx, sy + wy + oy, nCol);

    drawKaabaIcon(kx, ky + oy, IS_TINY ? 8 : 12);

    System.fillCircle(cx, cy + oy, IS_TINY ? 3 : 5, TH.dial);
    System.fillCircle(cx, cy + oy, IS_TINY ? 2 : 3, STATE.sunMode ? C_SUN_DOT : TH.text);
}

function drawCompassScreen(oy, sunPos, isDay) {
    var qibla = calcQibla(STATE.lat, STATE.lng);
    var sunAz = sunPos.az;
    var relAngle = qibla - sunAz;
    while (relAngle > 180) relAngle -= 360;
    while (relAngle < -180) relAngle += 360;

    var hdrH = IS_TINY ? 18 : 24;
    var ftrH = IS_TINY ? 18 : 26;
    System.fillRect(0, oy, SW, hdrH, TH.hdr);
    System.setTextColor(C_WHITE, TH.hdr);
    var hdr = STATE.sunMode ? (isDay ? "Point Sun Icon at Sun" : "Night! Try North Mode") : "Qibla from North";
    System.drawString(hdr, Math.floor(SW / 2) - Math.floor(hdr.length * 3), (IS_TINY ? 5 : 8) + oy, 1);

    var degDisplay = STATE.sunMode ? Math.round(Math.abs(relAngle)) : (Math.round(qibla) % 360);
    var instText = "";
    var instCol = TH.degCol;
    if (STATE.sunMode) {
        if (!isDay) {
            instText = "Sun Down (Use North)";
            instCol = C_ACCENT;
        } else if (Math.abs(relAngle) < 5) {
            instText = "Qibla is AHEAD!";
            instCol = TH.degCol;
        } else if (relAngle > 0) {
            instText = "Turn RIGHT " + Math.round(relAngle) + " deg";
            instCol = C_ORANGE;
        } else {
            instText = "Turn LEFT " + Math.round(Math.abs(relAngle)) + " deg";
            instCol = C_ORANGE;
        }
    } else {
        instText = "Bearing from North";
        instCol = TH.muted;
    }

    var dnBadge = !isClockValid() ? "Set Clock!" : (isDay ? ("DAY " + Math.round(sunPos.alt) + "d") : "NIGHT");
    var dnCol = !isClockValid() ? C_RED : (isDay ? C_ORANGE : C_TAB_TEXT);

    var availH = SH - hdrH - ftrH;
    if (IS_LANDSCAPE) {
        var r = IS_TINY ? Math.min(44, Math.floor((availH - 8) / 2)) : Math.min(82, Math.floor((availH - 10) / 2));
        var cx = IS_TINY ? 56 : Math.floor(SW * 0.32);
        var cy = hdrH + Math.floor(availH / 2);
        drawCompassWheel(cx, cy, r, sunAz, qibla, oy);

        var rx = IS_TINY ? 172 : Math.floor(SW * 0.74);
        drawKaabaIcon(rx - 26, (IS_TINY ? 26 : 44) + oy, IS_TINY ? 8 : 12);
        System.setTextColor(TH.text, TH.bg);
        System.drawString("QIBLA", rx - 14, (IS_TINY ? 22 : 40) + oy, 1);

        drawBigDegrees(degDisplay, rx, (IS_TINY ? 38 : 62) + oy, TH.degCol);

        System.setTextColor(instCol, TH.bg);
        System.drawString(instText, rx - Math.floor(instText.length * 3), (IS_TINY ? 62 : 96) + oy, 1);

        var nInfo = "N:" + Math.round(qibla) + " " + STATE.locationName.substring(0, 11);
        System.setTextColor(TH.muted, TH.bg);
        System.drawString(nInfo, rx - Math.floor(nInfo.length * 3), (IS_TINY ? 76 : 116) + oy, 1);

        var badgeY = IS_TINY ? 93 : 135;
        if (isDay) drawSunIcon(rx - 32, badgeY + 3 + oy, 3);
        else drawMoonIcon(rx - 32, badgeY + 3 + oy, 4, TH.bg);
        System.setTextColor(dnCol, TH.bg);
        System.drawString(dnBadge, rx - 22, badgeY + oy, 1);
    } else {
        var r2 = Math.min(84, Math.floor(Math.min(SW - 30, availH - 76) / 2));
        var cx2 = Math.floor(SW / 2);
        var cy2 = 32 + r2;
        drawCompassWheel(cx2, cy2, r2, sunAz, qibla, oy);

        var degY = cy2 + r2 + 10;
        drawBigDegrees(degDisplay, cx2, degY + oy, TH.degCol);

        System.setTextColor(instCol, TH.bg);
        System.drawString(instText, cx2 - Math.floor(instText.length * 3), degY + 28 + oy, 1);

        var nInfo2 = "From N: " + Math.round(qibla) + " | " + STATE.locationName;
        System.setTextColor(TH.muted, TH.bg);
        System.drawString(nInfo2, cx2 - Math.floor(nInfo2.length * 3), degY + 42 + oy, 1);

        var badgeY2 = degY + 56;
        if (isDay) drawSunIcon(cx2 - 32, badgeY2 + 3 + oy, 3);
        else drawMoonIcon(cx2 - 32, badgeY2 + 3 + oy, 4, TH.bg);
        System.setTextColor(dnCol, TH.bg);
        System.drawString(dnBadge, cx2 - 22, badgeY2 + oy, 1);
    }

    var barY = SH - ftrH;
    var w3 = Math.floor(SW / 3);
    System.fillRect(0, barY + oy, SW, ftrH, C_BAR);
    System.fillRect(w3, barY + 3 + oy, 1, ftrH - 6, TH.muted);
    System.fillRect(w3 * 2, barY + 3 + oy, 1, ftrH - 6, TH.muted);

    System.setTextColor(C_WHITE, C_BAR);
    System.drawString("< Loc", Math.floor((w3 - 30) / 2), barY + (IS_TINY ? 5 : 9) + oy, 1);

    System.setTextColor(C_ACCENT, C_BAR);
    var mLbl = STATE.sunMode ? "SUN" : "NORTH";
    System.drawString(mLbl, w3 + Math.floor((w3 - mLbl.length * 6) / 2), barY + (IS_TINY ? 5 : 9) + oy, 1);

    System.setTextColor(C_TAB_TEXT, C_BAR);
    var thLbl = (STATE.themeMode === "auto") ? "Thm:Auto" : ((STATE.themeMode === "day") ? "Thm:Day" : "Thm:Ngt");
    System.drawString(thLbl, w3 * 2 + Math.floor((SW - w3 * 2 - thLbl.length * 6) / 2), barY + (IS_TINY ? 5 : 9) + oy, 1);
}

// --- Overlays ---
function getDropdownCount() {
    return (STATE.modalMode === "country") ? COUNTRIES.length : CUR_CITIES.length;
}

function getDropdownItem(idx) {
    if (STATE.modalMode === "country") return COUNTRIES[idx] || "";
    return CUR_CITIES[idx] ? CUR_CITIES[idx].name : "";
}

function drawDropdownOverlay(oy) {
    var count = getDropdownCount();
    var title = (STATE.modalMode === "country") ? ("Country (" + count + ")") : ("City (" + count + ")");
    var hdrH = IS_TINY ? 20 : 26;
    var ftrH = IS_TINY ? 20 : 26;

    System.fillRect(0, oy, SW, hdrH, TH.hdr);
    System.setTextColor(C_WHITE, TH.hdr);
    System.drawString(title, Math.floor(SW / 2) - Math.floor(title.length * 3), (IS_TINY ? 6 : 9) + oy, 1);

    var listTop = hdrH + 1;
    var rowH = IS_TINY ? 18 : 26;
    var visRows = Math.floor((SH - ftrH - listTop) / rowH);

    if (STATE.modalCursor < STATE.modalScroll) STATE.modalScroll = STATE.modalCursor;
    if (STATE.modalCursor >= STATE.modalScroll + visRows) STATE.modalScroll = STATE.modalCursor - visRows + 1;

    for (var i = 0; i < visRows; i++) {
        var idx = STATE.modalScroll + i;
        if (idx >= count) break;
        var ry = listTop + i * rowH;
        var isCur = (idx === STATE.modalCursor);
        var rbg = isCur ? C_FOCUS : TH.modalBg;
        var rfg = isCur ? C_WHITE : TH.text;
        System.fillRect(0, ry + oy, SW, rowH - 1, rbg);
        System.fillRect(0, ry + rowH - 1 + oy, SW, 1, TH.border);
        System.setTextColor(rfg, rbg);
        System.drawString(getDropdownItem(idx), 8, ry + (IS_TINY ? 5 : 6) + oy, IS_TINY ? 1 : 2);
    }

    var barY = SH - ftrH;
    var bw = Math.floor(SW / 6);
    var acts = ["Esc", "<<", "Up", "Dn", ">>", "OK"];
    System.fillRect(0, barY + oy, SW, ftrH, C_BAR);
    for (var a = 0; a < 6; a++) {
        var ax = a * bw;
        var aw = (a === 5) ? (SW - ax) : bw;
        if (a > 0) System.fillRect(ax, barY + 3 + oy, 1, ftrH - 6, TH.muted);
        System.setTextColor((a === 5) ? C_ACCENT : C_WHITE, C_BAR);
        System.drawString(acts[a], ax + Math.floor((aw - acts[a].length * 6) / 2), barY + (IS_TINY ? 6 : 8) + oy, 1);
    }
}

var KEYPAD_KEYS = ["1","2","3","4","5","6","7","8","9",".","0","-","Del","Lat/Lng","Cancel","Save"];

function getKeypadRect(idx) {
    var col = idx % 4, row = Math.floor(idx / 4);
    var topY = IS_TINY ? 53 : (IS_LANDSCAPE ? 84 : 108);
    var botY = SH - (IS_TINY ? 3 : 8);
    var gap = IS_TINY ? 2 : 4;
    var kw = Math.floor((SW - 20 - gap * 3) / 4);
    var kh = Math.floor((botY - topY - gap * 3) / 4);
    return { x: 10 + col * (kw + gap), y: topY + row * (kh + gap), w: kw, h: kh };
}

function drawCoordsOverlay(oy) {
    var hdrH = IS_TINY ? 18 : 24;
    System.fillRect(0, oy, SW, hdrH, TH.hdr);
    System.setTextColor(C_WHITE, TH.hdr);
    System.drawString("Custom Coordinates", Math.floor(SW / 2) - 54, (IS_TINY ? 5 : 8) + oy, 1);

    var boxW = Math.floor((SW - 26) / 2);
    var boxH = IS_TINY ? 28 : (IS_LANDSCAPE ? 36 : 44);
    var boxY = hdrH + 3;
    var boxes = [
        { x: 10, y: boxY, lbl: "LAT (-90..90)", val: STATE.editLatStr },
        { x: 16 + boxW, y: boxY, lbl: "LNG (-180..180)", val: STATE.editLngStr }
    ];
    for (var b = 0; b < 2; b++) {
        var act = (STATE.editField === b);
        System.fillRect(boxes[b].x, boxes[b].y + oy, boxW, boxH, TH.card);
        drawBoxOutline(boxes[b].x, boxes[b].y + oy, boxW, boxH, act ? C_FOCUS : TH.border);
        System.setTextColor(act ? C_FOCUS : TH.muted, TH.card);
        System.drawString(boxes[b].lbl, boxes[b].x + 4, boxes[b].y + 3 + oy, 1);
        System.setTextColor(TH.text, TH.card);
        System.drawString(boxes[b].val + (act ? "_" : ""), boxes[b].x + 5, boxes[b].y + (IS_TINY ? 15 : 18) + oy, IS_TINY ? 1 : 2);
    }

    if (STATE.editErr && !IS_TINY) {
        System.setTextColor(C_RED, TH.modalBg);
        System.drawString(STATE.editErr, 12, boxY + boxH + 4 + oy, 1);
    }

    for (var k = 0; k < 16; k++) {
        var r = getKeypadRect(k);
        var lbl = KEYPAD_KEYS[k];
        var bg = (k === 15) ? TH.hdr : ((k === 14) ? C_BAR : ((k === 12 || k === 13) ? TH.bg : TH.card));
        var fg = (k === 15) ? C_ACCENT : ((k === 14) ? C_WHITE : TH.text);
        System.fillRect(r.x, r.y + oy, r.w, r.h, bg);
        drawBoxOutline(r.x, r.y + oy, r.w, r.h, TH.border);
        System.setTextColor(fg, bg);
        System.drawString(lbl, r.x + Math.floor((r.w - lbl.length * 6) / 2), r.y + Math.floor((r.h - 8) / 2) + oy, 1);
    }
}

function getTimeStepperRows() {
    var top = IS_TINY ? 21 : 34;
    var rowH = IS_TINY ? 20 : (IS_LANDSCAPE ? 30 : 38);
    var gap = IS_TINY ? 2 : 5;
    return [
        { y: top, h: rowH, lbl: "Year", val: String(STATE.tYear) },
        { y: top + (rowH + gap), h: rowH, lbl: "Mon/Day", val: pad2(STATE.tMonth) + "/" + pad2(STATE.tDay) },
        { y: top + 2 * (rowH + gap), h: rowH, lbl: "UTC Hr", val: pad2(STATE.tHour) + ":" + pad2(STATE.tMin) },
        { y: top + 3 * (rowH + gap), h: rowH, lbl: "Min +15", val: "Step" }
    ];
}

function drawTimeOverlay(oy) {
    var hdrH = IS_TINY ? 18 : 24;
    var ftrH = IS_TINY ? 20 : 28;
    System.fillRect(0, oy, SW, hdrH, TH.hdr);
    System.setTextColor(C_WHITE, TH.hdr);
    System.drawString("Set UTC Time", Math.floor(SW / 2) - 36, (IS_TINY ? 5 : 8) + oy, 1);

    var rows = getTimeStepperRows();
    var btnW = IS_TINY ? 36 : 44;
    for (var i = 0; i < rows.length; i++) {
        var r = rows[i];
        var isFoc = (STATE.focusIndex === i);
        System.fillRect(10, r.y + oy, btnW, r.h, TH.card);
        drawBoxOutline(10, r.y + oy, btnW, r.h, TH.border);
        System.setTextColor(TH.text, TH.card);
        System.drawString("-", 10 + Math.floor(btnW / 2) - 3, r.y + Math.floor((r.h - 8) / 2) + oy, 1);

        var midX = 14 + btnW;
        var midW = SW - 28 - 2 * btnW;
        System.fillRect(midX, r.y + oy, midW, r.h, isFoc ? C_FOCUS : TH.card);
        drawBoxOutline(midX, r.y + oy, midW, r.h, isFoc ? C_FOCUS : TH.border);
        System.setTextColor(isFoc ? C_WHITE : TH.muted, isFoc ? C_FOCUS : TH.card);
        System.drawString(r.lbl + ":", midX + 5, r.y + Math.floor((r.h - 8) / 2) + oy, 1);
        System.setTextColor(isFoc ? C_ACCENT : TH.degCol, isFoc ? C_FOCUS : TH.card);
        System.drawString(r.val, midX + midW - r.val.length * 6 - 5, r.y + Math.floor((r.h - 8) / 2) + oy, 1);

        var px = SW - 10 - btnW;
        System.fillRect(px, r.y + oy, btnW, r.h, TH.card);
        drawBoxOutline(px, r.y + oy, btnW, r.h, TH.border);
        System.setTextColor(TH.text, TH.card);
        System.drawString("+", px + Math.floor(btnW / 2) - 3, r.y + Math.floor((r.h - 8) / 2) + oy, 1);
    }

    var barY = SH - ftrH;
    var half = Math.floor(SW / 2);
    System.fillRect(0, barY + oy, SW, ftrH, C_BAR);
    System.setTextColor(C_WHITE, C_BAR);
    System.drawString("Cancel", Math.floor((half - 36) / 2), barY + (IS_TINY ? 6 : 10) + oy, 1);
    System.fillRect(half, barY + 3 + oy, 1, ftrH - 6, TH.muted);
    System.setTextColor(C_ACCENT, C_BAR);
    System.drawString("Apply UTC", half + Math.floor((half - 54) / 2), barY + (IS_TINY ? 6 : 10) + oy, 1);
}

// --- Render Dispatcher ---
function renderFrame() {
    var sunPos = calcSunPos(STATE.lat, STATE.lng);
    var isDay = isAstronomicalDay(sunPos);
    var wantNight = (STATE.themeMode === "night") || (STATE.themeMode === "auto" && !isDay);
    applyThemePalette(wantNight);

    var bg = (STATE.overlay !== null) ? TH.modalBg : TH.bg;
    if (useSprite) {
        for (var s = 0; s < SLICES; s++) {
            var sliceY = s * SLICE_H;
            System.bindSprite(true);
            System.fillScreen(bg);
            if (STATE.overlay === "dropdown") drawDropdownOverlay(-sliceY);
            else if (STATE.overlay === "coords") drawCoordsOverlay(-sliceY);
            else if (STATE.overlay === "time") drawTimeOverlay(-sliceY);
            else if (STATE.screen === "tip") drawTipScreen(-sliceY);
            else if (STATE.screen === "location") drawLocationScreen(-sliceY);
            else drawCompassScreen(-sliceY, sunPos, isDay);
            System.bindSprite(false);
            System.pushSprite(0, sliceY);
        }
    } else {
        System.fillScreen(bg);
        if (STATE.overlay === "dropdown") drawDropdownOverlay(0);
        else if (STATE.overlay === "coords") drawCoordsOverlay(0);
        else if (STATE.overlay === "time") drawTimeOverlay(0);
        else if (STATE.screen === "tip") drawTipScreen(0);
        else if (STATE.screen === "location") drawLocationScreen(0);
        else drawCompassScreen(0, sunPos, isDay);
    }
}

// --- Modal & Action Logic ---
function openDropdown(mode) {
    STATE.modalMode = mode;
    STATE.overlay = "dropdown";
    var count = getDropdownCount();
    STATE.modalCursor = (mode === "country") ? STATE.countryIdx : STATE.cityIdx;
    if (STATE.modalCursor >= count) STATE.modalCursor = 0;
    var hdrH = IS_TINY ? 20 : 26, ftrH = IS_TINY ? 20 : 26, rowH = IS_TINY ? 18 : 26;
    var visRows = Math.floor((SH - hdrH - ftrH - 1) / rowH);
    STATE.modalScroll = Math.max(0, STATE.modalCursor - Math.floor(visRows / 2));
}

function confirmDropdown() {
    STATE.gpsScanning = false;
    STATE.statusMsg = "";
    if (STATE.modalMode === "country") {
        STATE.countryIdx = STATE.modalCursor;
        STATE.cityIdx = 0;
        loadCitiesForCountry(STATE.countryIdx);
    } else {
        STATE.cityIdx = STATE.modalCursor;
    }
    updateCoordinatesFromCity();
    saveState();
    STATE.overlay = null;
}

function jumpDropdownLetter(ch) {
    var upper = ch.toUpperCase();
    var count = getDropdownCount();
    for (var i = 0; i < count; i++) {
        var name = getDropdownItem(i);
        if (name.length > 0 && name.charAt(0).toUpperCase() === upper) {
            STATE.modalCursor = i;
            return true;
        }
    }
    return false;
}

function openTimeEditor() {
    var now = getNowDate();
    STATE.tYear = Math.max(2024, now.getUTCFullYear());
    STATE.tMonth = now.getUTCMonth() + 1;
    STATE.tDay = now.getUTCDate();
    STATE.tHour = now.getUTCHours();
    STATE.tMin = now.getUTCMinutes();
    STATE.focusIndex = 0;
    STATE.overlay = "time";
}

function stepTimeRow(rowIdx, dir) {
    if (rowIdx === 0) STATE.tYear = Math.max(2024, Math.min(2035, STATE.tYear + dir));
    else if (rowIdx === 1) {
        STATE.tDay += dir;
        if (STATE.tDay > 31) { STATE.tDay = 1; STATE.tMonth++; if (STATE.tMonth > 12) STATE.tMonth = 1; }
        if (STATE.tDay < 1) { STATE.tDay = 31; STATE.tMonth--; if (STATE.tMonth < 1) STATE.tMonth = 12; }
    } else if (rowIdx === 2) {
        STATE.tHour = (STATE.tHour + dir + 24) % 24;
    } else if (rowIdx === 3) {
        STATE.tMin = (STATE.tMin + dir * 15 + 60) % 60;
    }
}

function applyManualTime() {
    var targetMs = Date.UTC(STATE.tYear, STATE.tMonth - 1, STATE.tDay, STATE.tHour, STATE.tMin, 0);
    STATE.timeOffsetMs = targetMs - (new Date()).getTime();
    STATE.focusIndex = 5;
    STATE.overlay = null;
}

function activateLocationButton(idx) {
    if (idx === 0) triggerGPS();
    else if (idx === 1) openTimeEditor();
    else if (idx === 2) {
        STATE.editLatStr = String(STATE.lat);
        STATE.editLngStr = String(STATE.lng);
        STATE.editField = 0;
        STATE.editErr = "";
        STATE.overlay = "coords";
    }
    else if (idx === 3) openDropdown("country");
    else if (idx === 4) openDropdown("city");
    else if (idx === 5) STATE.screen = "compass";
}

function handleKeypadChar(ch) {
    var cur = (STATE.editField === 0) ? STATE.editLatStr : STATE.editLngStr;
    if (ch === "Del") cur = cur.length > 0 ? cur.substring(0, cur.length - 1) : "";
    else if (ch === "-") cur = (cur.length > 0 && cur.charAt(0) === "-") ? cur.substring(1) : ("-" + cur);
    else if (ch === ".") { if (cur.indexOf(".") === -1) cur = (cur === "" || cur === "-") ? (cur + "0.") : (cur + "."); }
    else if (cur.length < 9) cur += ch;
    if (STATE.editField === 0) STATE.editLatStr = cur;
    else STATE.editLngStr = cur;
}

// --- Touch Handling ---
function handleTap(tx, ty) {
    if (STATE.overlay === "dropdown") {
        var ftrH = IS_TINY ? 20 : 26, hdrH = IS_TINY ? 20 : 26;
        var barY = SH - ftrH, count = getDropdownCount();
        if (ty >= barY) {
            var btn = Math.floor(tx / Math.floor(SW / 6));
            if (btn === 0) STATE.overlay = null;
            else if (btn === 1) STATE.modalCursor = Math.max(0, STATE.modalCursor - 10);
            else if (btn === 2 && STATE.modalCursor > 0) STATE.modalCursor--;
            else if (btn === 3 && STATE.modalCursor < count - 1) STATE.modalCursor++;
            else if (btn === 4) STATE.modalCursor = Math.min(count - 1, STATE.modalCursor + 10);
            else if (btn === 5) confirmDropdown();
            return true;
        }
        var listTop = hdrH + 1, rowH = IS_TINY ? 18 : 26;
        var visRows = Math.floor((barY - listTop) / rowH);
        if (ty >= listTop && ty < listTop + visRows * rowH) {
            var tapped = STATE.modalScroll + Math.floor((ty - listTop) / rowH);
            if (tapped >= 0 && tapped < count) {
                if (tapped === STATE.modalCursor) confirmDropdown();
                else STATE.modalCursor = tapped;
                return true;
            }
        }
        return false;
    }

    if (STATE.overlay === "coords") {
        var hdrH2 = IS_TINY ? 18 : 24, boxW = Math.floor((SW - 26) / 2);
        var boxH = IS_TINY ? 28 : (IS_LANDSCAPE ? 36 : 44), boxY = hdrH2 + 3;
        if (ty >= boxY && ty <= boxY + boxH) { STATE.editField = (tx < 13 + boxW) ? 0 : 1; return true; }
        for (var k = 0; k < 16; k++) {
            var r = getKeypadRect(k);
            if (tx >= r.x && tx <= r.x + r.w && ty >= r.y && ty <= r.y + r.h) {
                var key = KEYPAD_KEYS[k];
                if (key === "Cancel") STATE.overlay = null;
                else if (key === "Lat/Lng") STATE.editField = (STATE.editField === 0) ? 1 : 0;
                else if (key === "Save") {
                    var la = parseFloat(STATE.editLatStr), ln = parseFloat(STATE.editLngStr);
                    if (isNaN(la) || isNaN(ln) || la < -90 || la > 90 || ln < -180 || ln > 180) {
                        STATE.editErr = "Invalid Lat/Lng";
                    } else {
                        STATE.lat = Math.round(la * 1000) / 1000;
                        STATE.lng = Math.round(ln * 1000) / 1000;
                        STATE.locMode = "custom";
                        STATE.locationName = "Custom";
                        STATE.gpsScanning = false;
                        STATE.statusMsg = "";
                        saveState();
                        STATE.overlay = null;
                    }
                } else { handleKeypadChar(key); STATE.editErr = ""; }
                return true;
            }
        }
        return false;
    }

    if (STATE.overlay === "time") {
        var ftrH2 = IS_TINY ? 20 : 28;
        if (ty >= SH - ftrH2) {
            if (tx < Math.floor(SW / 2)) { STATE.focusIndex = 1; STATE.overlay = null; }
            else applyManualTime();
            return true;
        }
        var rows = getTimeStepperRows(), btnW = IS_TINY ? 36 : 44;
        for (var i = 0; i < rows.length; i++) {
            var rw = rows[i];
            if (ty >= rw.y && ty <= rw.y + rw.h) {
                var dir = 0;
                if (tx <= 10 + btnW) dir = -1;
                else if (tx >= SW - 10 - btnW) dir = 1;
                if (dir !== 0) { stepTimeRow(i, dir); return true; }
            }
        }
        return false;
    }

    if (STATE.screen === "tip") { STATE.screen = "location"; return true; }

    if (STATE.screen === "location") {
        var fH = IS_TINY ? 19 : 24;
        if (ty >= SH - fH) {
            if (tx < Math.floor(SW / 2)) STATE.screen = "tip";
            else cycleThemeMode();
            return true;
        }
        var btns = getLocButtons();
        for (var b = 0; b < btns.length; b++) {
            var br = btns[b];
            if (tx >= br.x && tx <= br.x + br.w && ty >= br.y && ty <= br.y + br.h) {
                STATE.focusIndex = b;
                activateLocationButton(b);
                return true;
            }
        }
        return false;
    }

    if (STATE.screen === "compass") {
        var ftrH3 = IS_TINY ? 18 : 26;
        if (ty >= SH - ftrH3) {
            var w3 = Math.floor(SW / 3);
            if (tx < w3) STATE.screen = "location";
            else if (tx < w3 * 2) STATE.sunMode = !STATE.sunMode;
            else cycleThemeMode();
            return true;
        }
        return false;
    }
    return false;
}

// --- Trackball / Physical Keyboard Navigation ---
function handleNav(dir, click, keyChar) {
    if (STATE.overlay === "dropdown") {
        var count = getDropdownCount();
        if (dir === "up" && STATE.modalCursor > 0) { STATE.modalCursor--; return true; }
        if (dir === "down" && STATE.modalCursor < count - 1) { STATE.modalCursor++; return true; }
        if (dir === "left") { STATE.modalCursor = Math.max(0, STATE.modalCursor - 10); return true; }
        if (dir === "right") { STATE.modalCursor = Math.min(count - 1, STATE.modalCursor + 10); return true; }
        if (keyChar && ((keyChar >= "a" && keyChar <= "z") || (keyChar >= "A" && keyChar <= "Z"))) {
            return jumpDropdownLetter(keyChar);
        }
        if (click) { confirmDropdown(); return true; }
        return false;
    }
    if (STATE.overlay === "coords") {
        if (keyChar && ((keyChar >= "0" && keyChar <= "9") || keyChar === "." || keyChar === "-")) {
            handleKeypadChar(keyChar);
            return true;
        }
        if (dir === "left" || dir === "right") { STATE.editField = (STATE.editField === 0) ? 1 : 0; return true; }
        if (click) {
            var la = parseFloat(STATE.editLatStr), ln = parseFloat(STATE.editLngStr);
            if (!isNaN(la) && !isNaN(ln) && la >= -90 && la <= 90 && ln >= -180 && ln <= 180) {
                STATE.lat = Math.round(la * 1000) / 1000;
                STATE.lng = Math.round(ln * 1000) / 1000;
                STATE.locMode = "custom";
                STATE.locationName = "Custom";
                saveState();
                STATE.overlay = null;
            }
            return true;
        }
        return false;
    }
    if (STATE.overlay === "time") {
        if (dir === "up" && STATE.focusIndex > 0) { STATE.focusIndex--; return true; }
        if (dir === "down" && STATE.focusIndex < 3) { STATE.focusIndex++; return true; }
        if (dir === "left") { stepTimeRow(STATE.focusIndex, -1); return true; }
        if (dir === "right") { stepTimeRow(STATE.focusIndex, 1); return true; }
        if (click) { applyManualTime(); return true; }
        return false;
    }
    if (keyChar === "t" || keyChar === "T") { cycleThemeMode(); return true; }
    if (STATE.screen === "tip") {
        if (click || dir === "right") { STATE.screen = "location"; return true; }
        return false;
    }
    if (STATE.screen === "location") {
        if (dir === "up" || dir === "left") { STATE.focusIndex = (STATE.focusIndex + 5) % 6; return true; }
        if (dir === "down" || dir === "right") { STATE.focusIndex = (STATE.focusIndex + 1) % 6; return true; }
        if (click) { activateLocationButton(STATE.focusIndex); return true; }
        return false;
    }
    if (STATE.screen === "compass") {
        if (dir === "left") { STATE.screen = "location"; return true; }
        if (click || dir === "up" || dir === "down" || keyChar === "m" || keyChar === "M") {
            STATE.sunMode = !STATE.sunMode;
            return true;
        }
        return false;
    }
    return false;
}

// --- Init & Main Loop ---
initCountryIndex();
loadSavedState();

var needsRedraw = true;
var wasTouched = false;
var lastSec = -1;

while (true) {
    try {
        var touch = System.getTouch();
        if (touch && touch.touched) {
            if (!wasTouched) {
                wasTouched = true;
                if (handleTap(touch.x, touch.y)) needsRedraw = true;
            }
        } else {
            wasTouched = false;
        }
    } catch (e) {}

    try {
        if (typeof Trackball !== "undefined" && Trackball && typeof Trackball.getState === "function") {
            var tb = Trackball.getState();
            if (tb) {
                if (tb.up && handleNav("up", false, null)) needsRedraw = true;
                if (tb.down && handleNav("down", false, null)) needsRedraw = true;
                if (tb.left && handleNav("left", false, null)) needsRedraw = true;
                if (tb.right && handleNav("right", false, null)) needsRedraw = true;
                if (tb.clicked && handleNav(null, true, null)) needsRedraw = true;
            }
        }
    } catch (e) {}

    try {
        if (typeof Keyboard !== "undefined" && Keyboard) {
            var kbReady = (typeof Keyboard.isAvailable === "function") ? Keyboard.isAvailable() : true;
            if (kbReady && typeof Keyboard.getEvent === "function") {
                var ev = Keyboard.getEvent();
                if (ev) {
                    var kn = ev.name || "";
                    var ch = ev.char || null;
                    if (kn === "Up" && handleNav("up", false, null)) needsRedraw = true;
                    else if (kn === "Down" && handleNav("down", false, null)) needsRedraw = true;
                    else if (kn === "Left" && handleNav("left", false, null)) needsRedraw = true;
                    else if (kn === "Right" && handleNav("right", false, null)) needsRedraw = true;
                    else if (kn === "Enter" && handleNav(null, true, null)) needsRedraw = true;
                    else if (kn === "Backspace") {
                        if (STATE.overlay === "coords") { handleKeypadChar("Del"); needsRedraw = true; }
                        else if (STATE.overlay !== null) { STATE.overlay = null; needsRedraw = true; }
                        else if (STATE.screen === "compass") { STATE.screen = "location"; needsRedraw = true; }
                    } else if (ch && handleNav(null, false, ch)) {
                        needsRedraw = true;
                    }
                }
            }
        }
    } catch (e) {}

    if (pollGPS()) needsRedraw = true;

    if (STATE.overlay === null && STATE.screen === "compass" && STATE.sunMode) {
        var sec = getNowDate().getUTCSeconds();
        if (sec !== lastSec) {
            lastSec = sec;
            needsRedraw = true;
        }
    }

    if (needsRedraw) {
        renderFrame();
        needsRedraw = false;
    }

    System.delay(16);
}