import type {
  AmenityKey,
  ApplianceKey,
  BuildingStructure,
  ConditionLevel,
  DealType,
  District,
  FurnishLevel,
  Listing,
  ListingCardDTO,
  RoomCount,
} from "@core/shared-types";
import { DISTRICT_CENTERS } from "../constants";
import { OWNERS } from "./owners";
import { listingPhotos } from "./photos";
import { mulberry32, pick, pickN, randInt, roundTo } from "./prng";

const STREETS = [
  "пр. Туран",
  "ул. Кабанбай батыра",
  "пр. Мангилик Ел",
  "ул. Сыганак",
  "ул. Достык",
  "ул. Сарайшык",
  "пр. Кунаева",
  "ул. Иманова",
  "пр. Республики",
  "ул. Сауран",
  "пр. Тәуелсіздік",
  "ул. Бейбитшилик",
  "ул. Богенбай батыра",
] as const;

const COMPLEXES = [
  "Highvill",
  "Emerald Towers",
  "Talan Towers",
  "Нурсая",
  "Новый Город",
  "Алем",
  "Expo City",
  "Каскад",
  "Алтын Орда",
  "Тулпар",
  "Green Quarter",
  "Tokyo",
  "Crystal",
  "Premier Hall",
] as const;

const OPENERS = [
  "Светлая квартира с удобной планировкой и аккуратным ремонтом.",
  "Просторное жильё для комфортной жизни в спокойном дворе.",
  "Уютная квартира после свежего обновления интерьера.",
  "Функциональная планировка: кухня-гостиная и отдельные комнаты.",
  "Квартира готова к заезду — мебель и техника на месте.",
  "Тихий этаж, хорошая звукоизоляция и чистый подъезд.",
  "Панорамные окна дают много дневного света почти весь день.",
  "Идеальный вариант для семьи или длительной командировки.",
  "Современный ЖК с охраной, видеонаблюдением и ухоженной территорией.",
  "Квартира сдаётся собственником, без скрытых комиссий.",
  "Рядом парк и пешеходные дорожки — удобно для вечерних прогулок.",
  "Чистый двор, детская площадка и закрытая территория комплекса.",
  "Свежий ремонт в спокойных тонах, без лишнего декора.",
];

const DETAILS = [
  "Кухня оборудована холодильником, плитой и микроволновкой.",
  "В ванной есть стиральная машина и бойлер для горячей воды.",
  "Интернет проведён, можно подключить любимого провайдера за день.",
  "Есть балкон с местом для сушки и небольшим стеллажом.",
  "Подземный или гостевой паркинг доступен по запросу у УК.",
  "Школы и детские сады находятся в 5–10 минутах пешком.",
  "Супермаркеты и аптеки — в соседнем квартале.",
  "До остановки общественного транспорта около 4 минут.",
  "Окна выходят во двор, шума с проспекта почти не слышно.",
  "Окна на восток — мягкое утреннее солнце без перегрева вечером.",
  "Кондиционер установлен в гостиной и спальне.",
  "Высокие потолки и широкие подоконники визуально увеличивают комнаты.",
  "Кладовая и гардеробная помогают держать вещи в порядке.",
];

const RENT_CLOSERS = [
  "Возможна долгосрочная аренда от 6 месяцев, залог обсуждается.",
  "Показы по записи — отвечаю быстро в Telegram и по телефону.",
  "Документы и договор готовы, можно заехать в ближайшие дни.",
  "Коммунальные платежи по счётчикам, интернет оплачивается отдельно.",
  "Подходит для семьи с детьми, животные — по согласованию.",
  "Квартира проверена и поддерживается в чистоте между заездами.",
  "Рядом удобный выезд на основные проспекты Астаны.",
  "Готов показать онлайн или лично в удобное для вас время.",
  "Сдаётся только платёжеспособным арендаторам с договором.",
  "Пишите, если нужен короткий видеообзор комнат.",
];

const SALE_CLOSERS = [
  "Продажа от собственника, чистая история, готовы к сделке.",
  "Документы в порядке, можно оформить ипотеку в банках РК.",
  "Торг уместен при быстром выходе на сделку.",
  "Показы по записи — отвечаю в Telegram и по телефону.",
  "Ипотека и рассрочка обсуждаются с покупателем.",
  "Квартира свободна, передача ключей после оплаты.",
  "Юридическое сопровождение сделки при необходимости.",
  "Пишите за коротким видеообзором и планировкой.",
];

const AMENITIES: AmenityKey[] = [
  "internet",
  "parking",
  "balcony",
  "concierge",
  "elevator",
  "security",
  "playground",
  "ac",
  "washing_machine",
  "dishwasher",
  "near_metro",
];

const APPLIANCES: ApplianceKey[] = [
  "fridge",
  "stove",
  "oven",
  "microwave",
  "washer",
  "tv",
  "dishwasher",
];

const DISTRICT_QUOTA: { district: District; count: number }[] = [
  { district: "esil", count: 18 },
  { district: "almaty", count: 14 },
  { district: "saryarka", count: 10 },
  { district: "baikonur", count: 10 },
  { district: "nura", count: 8 },
];

function roomWord(rooms: RoomCount): string {
  if (rooms === 0) return "Студия";
  if (rooms === 1) return "1-комнатная квартира";
  if (rooms === 2) return "2-комнатная квартира";
  if (rooms === 3) return "3-комнатная квартира";
  return "4-комнатная квартира";
}

function buildDescription(rng: () => number, dealType: DealType): string {
  const p1 = pick(rng, OPENERS);
  const d1 = pick(rng, DETAILS);
  const d2 = pick(rng, DETAILS.filter((x) => x !== d1));
  const d3 = pick(rng, DETAILS.filter((x) => x !== d1 && x !== d2));
  const closer = pick(rng, dealType === "sale" ? SALE_CLOSERS : RENT_CLOSERS);
  return `${p1}\n\n${d1} ${d2} ${d3}\n\n${closer}`;
}

function generateListings(): Listing[] {
  const rng = mulberry32(20260309);
  const listings: Listing[] = [];
  let seq = 1001;
  const now = Date.now();

  for (const { district, count } of DISTRICT_QUOTA) {
    for (let i = 0; i < count; i++) {
      const owner = OWNERS[(seq + i) % OWNERS.length]!;
      const rooms = pick(rng, [0, 1, 1, 2, 2, 2, 3, 3, 4] as RoomCount[]);
      const areaBase = rooms === 0 ? 28 : rooms === 1 ? 40 : rooms === 2 ? 58 : rooms === 3 ? 85 : 110;
      const area = areaBase + randInt(rng, -4, 18);
      const kitchenArea = Math.max(6, Math.round(area * (0.12 + rng() * 0.08)));
      const floorsTotal = randInt(rng, 9, 25);
      const floor = randInt(rng, 2, floorsTotal - 1);
      const center = DISTRICT_CENTERS[district] ?? {
        lat: 51.16,
        lng: 71.45,
        rate: 4000,
      };
      const dealType: DealType = rng() < 0.42 ? "sale" : "rent";
      const rate = center.rate * (0.9 + rng() * 0.25);
      const rentPrice = Math.min(700_000, Math.max(130_000, roundTo(area * rate, 5_000)));
      // Sale: ~₽/₸ market-ish for Astana flats — roughly 350k–650k ₸ per m²
      const salePerM2 = roundTo(350_000 + rng() * 300_000, 5_000);
      const salePrice = Math.min(
        120_000_000,
        Math.max(12_000_000, roundTo(area * salePerM2, 500_000))
      );
      const price = dealType === "sale" ? salePrice : rentPrice;
      const complex = pick(rng, COMPLEXES);
      const street = pick(rng, STREETS);
      const house = randInt(rng, 1, 68);
      const photoCount = randInt(rng, 6, 10);
      const photos = listingPhotos(rng, photoCount);
      const publishedDaysAgo = randInt(rng, 0, 45);
      const publishedAt = new Date(now - publishedDaysAgo * 86_400_000 - randInt(rng, 0, 20) * 3_600_000).toISOString();
      const isNew = publishedDaysAgo <= 2 && listings.filter((l) => l.isNew).length < 12;
      const verified = rng() < 0.4;
      const furnished = pick(rng, ["full", "full", "partial", "none"] as FurnishLevel[]);
      const buildingType = pick(rng, ["monolith", "monolith", "brick", "panel"] as BuildingStructure[]);
      const condition = pick(rng, ["euro-renovation", "good", "good", "cosmetic"] as ConditionLevel[]);
      const amenities = pickN(rng, AMENITIES, randInt(rng, 4, 8));
      const appliances =
        furnished === "none" ? pickN(rng, APPLIANCES, 2) : pickN(rng, APPLIANCES, randInt(rng, 4, 7));
      const nearMetro = amenities.includes("near_metro") || rng() < 0.35;

      const listing: Listing = {
        id: `jl-${seq}`,
        title: `${roomWord(rooms)}, ЖК ${complex}, ${area}\u00a0м²`,
        description: buildDescription(rng, dealType),
        dealType,
        price,
        deposit: dealType === "sale" ? 0 : rentPrice,
        city: "astana",
        district,
        complex,
        address: `${street} ${house}`,
        lat: center.lat + (rng() - 0.5) * 0.04,
        lng: center.lng + (rng() - 0.5) * 0.05,
        rooms,
        area,
        kitchenArea,
        floor,
        floorsTotal,
        buildingType,
        yearBuilt: randInt(rng, 2005, 2024),
        ceilingHeight: Number((2.7 + rng() * 0.5).toFixed(1)),
        condition,
        furnished,
        appliances,
        amenities,
        petsAllowed: dealType === "sale" ? false : rng() < 0.35,
        childrenAllowed: rng() < 0.75,
        utilitiesIncluded: dealType === "sale" ? false : rng() < 0.2,
        minTermMonths: dealType === "sale" ? 0 : pick(rng, [6, 6, 12, 12]),
        availableFrom: new Date(now + randInt(rng, 0, 14) * 86_400_000).toISOString().slice(0, 10),
        nearMetro,
        photos,
        status: "ACTIVE",
        source: rng() < 0.15 ? "telegram" : "web",
        verified,
        isNew: isNew || (listings.filter((l) => l.isNew).length < 12 && publishedDaysAgo <= 2),
        views: randInt(rng, 40, 1800),
        favoritesCount: randInt(rng, 0, 86),
        contactPhone: owner.phone,
        telegramUsername: owner.telegram,
        authorId: owner.id,
        owner: { ...owner },
        publishedAt,
        createdAt: publishedAt,
      };

      listings.push(listing);
      seq += 1;
    }
  }

  // Ensure exactly 12 isNew
  const sortedByDate = [...listings].sort(
    (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
  );
  const newIds = new Set(sortedByDate.slice(0, 12).map((l) => l.id));
  for (const listing of listings) {
    listing.isNew = newIds.has(listing.id);
  }

  return listings;
}

export const SEED_LISTINGS: Listing[] = generateListings();

export function toCard(listing: Listing): ListingCardDTO {
  return {
    id: listing.id,
    title: listing.title,
    dealType: listing.dealType,
    price: listing.price,
    city: listing.city,
    district: listing.district,
    address: listing.address,
    complex: listing.complex,
    rooms: listing.rooms,
    area: listing.area,
    floor: listing.floor,
    floorsTotal: listing.floorsTotal,
    coverPhoto: listing.photos[0]!,
    photoCount: listing.photos.length,
    verified: listing.verified,
    furnished: listing.furnished,
    petsAllowed: listing.petsAllowed,
    isNew: listing.isNew,
    createdAt: listing.createdAt,
    publishedAt: listing.publishedAt,
  };
}
