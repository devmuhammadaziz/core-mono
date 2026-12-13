"use client";

import { useState } from "react";
import { SearchNormal1, Setting4 } from "iconsax-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/Accordion";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { Combobox } from "@/components/ui/Combobox";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/Dialog";
import { Drawer, DrawerBody, DrawerContent, DrawerFooter, DrawerHeader, DrawerTitle } from "@/components/ui/Drawer";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/DropdownMenu";
import { FilterPill } from "@/components/ui/FilterPill";
import { Input } from "@/components/ui/Input";
import { PhoneInput } from "@/components/ui/PhoneInput";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/Popover";
import { PriceInput } from "@/components/ui/PriceInput";
import { Select } from "@/components/ui/Select";
import { Slider } from "@/components/ui/Slider";
import { Switch } from "@/components/ui/Switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/Tabs";
import { Textarea } from "@/components/ui/Textarea";
import { ToggleGroup } from "@/components/ui/ToggleGroup";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/Tooltip";
import { toast } from "@/components/ui/Toast";
import { SearchBar } from "@/components/home/SearchBar";
import { ClientListingCard } from "@/components/listings/ClientListingCard";
import { GalleryLightbox } from "@/components/detail/GalleryLightbox";
import { HERO_PHOTO } from "@/lib/city-photos";
import type { ListingCardView } from "@/lib/listing-map";
import { formatPrice } from "@/lib/format";

const DEV_CARD: ListingCardView = {
  id: "dev-ui-sample",
  title: "UI sample",
  dealType: "rent",
  price: 250_000,
  city: "astana",
  district: "esil",
  address: "Sample street 1",
  complex: "",
  rooms: 2,
  area: 54,
  floor: 5,
  floorsTotal: 12,
  coverPhoto: HERO_PHOTO,
  photoCount: 3,
  verified: true,
  furnished: "full",
  petsAllowed: true,
  isNew: true,
  createdAt: new Date().toISOString(),
  publishedAt: new Date().toISOString(),
};

function Section({
  title,
  note,
  children,
}: {
  title: string;
  note?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-4 rounded-[20px] border border-border bg-surface p-5">
      <div>
        <h2 className="text-lg font-bold text-ink">{title}</h2>
        {note ? <p className="text-sm text-muted">{note}</p> : null}
      </div>
      {children}
    </section>
  );
}

export function DevUiClient() {
  const [selectValue, setSelectValue] = useState("esil");
  const [comboValue, setComboValue] = useState("");
  const [rooms, setRooms] = useState<string[]>(["2"]);
  const [price, setPrice] = useState<number | "">(250000);
  const [phone, setPhone] = useState("+77001234567");
  const [slider, setSlider] = useState([150000, 450000]);
  const [checked, setChecked] = useState(true);
  const [switched, setSwitched] = useState(true);
  const [text, setText] = useState("Қазақша / Русский long text sample for wrapping checks");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [galleryIndex, setGalleryIndex] = useState(0);

  const card = DEV_CARD;
  const galleryPhotos = [HERO_PHOTO, HERO_PHOTO, HERO_PHOTO];

  const controls = (
    <>
      <Section title="Buttons" note="default · hover · focus · disabled · loading">
        <div className="flex flex-wrap gap-2">
          <Button>Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="ink">Ink</Button>
          <Button disabled>Disabled</Button>
          <Button loading>Loading</Button>
        </div>
      </Section>

      <Section title="Select" note="field 48px · pill 40px · portal menu">
        <div className="grid gap-3 md:grid-cols-2">
          <Select
            variant="field"
            value={selectValue}
            onValueChange={setSelectValue}
            options={[
              { value: "esil", label: "Есиль" },
              { value: "almaty", label: "Алматы" },
              { value: "saryarka", label: "Сарыарка — очень длинное название района" },
            ]}
            placeholder="Район"
          />
          <Select
            variant="pill"
            value={selectValue}
            onValueChange={setSelectValue}
            options={[
              { value: "esil", label: "Есиль" },
              { value: "almaty", label: "Алматы" },
            ]}
          />
          <Select disabled options={[{ value: "x", label: "Disabled" }]} placeholder="Disabled" />
        </div>
      </Section>

      <Section title="Combobox (cmdk)">
        <div className="overflow-hidden rounded-[16px] border border-border">
          <Combobox
            value={comboValue}
            onSelect={setComboValue}
            placeholder="Район или ЖК"
            emptyLabel="Ничего не найдено"
            items={[
              { value: "", label: "Любой район", group: "Районы", count: 60 },
              { value: "esil", label: "Есиль", group: "Районы", count: 18 },
              { value: "highvill", label: "Highvill", group: "ЖК", count: 4 },
            ]}
          />
        </div>
      </Section>

      <Section title="Popover / DropdownMenu / Tooltip">
        <div className="flex flex-wrap gap-3">
          <Popover>
            <PopoverTrigger asChild>
              <FilterPill>Район</FilterPill>
            </PopoverTrigger>
            <PopoverContent className="w-64 p-3">Popover content · hover rows</PopoverContent>
          </Popover>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="secondary" size="sm">
                Menu
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem>Профиль</DropdownMenuItem>
              <DropdownMenuRadioGroup value="ru">
                <DropdownMenuRadioItem value="ru">Русский</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="kk">Қазақша</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="en">English</DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="sm">
                Tooltip
              </Button>
            </TooltipTrigger>
            <TooltipContent>Focus / hover tip</TooltipContent>
          </Tooltip>
        </div>
      </Section>

      <Section title="Switch · Checkbox · ToggleGroup · Slider">
        <div className="space-y-4">
          <Switch label="Проверенные" checked={switched} onCheckedChange={setSwitched} />
          <Checkbox label="С питомцами" checked={checked} onCheckedChange={(v) => setChecked(Boolean(v))} />
          <ToggleGroup
            type="multiple"
            variant="rooms"
            value={rooms}
            onValueChange={(v) => setRooms(Array.isArray(v) ? v : [])}
            options={[
              { value: "0", label: "Студия" },
              { value: "1", label: "1" },
              { value: "2", label: "2" },
              { value: "3", label: "3" },
              { value: "4", label: "4+" },
            ]}
          />
          <Slider value={slider} min={100000} max={700000} step={5000} onValueChange={setSlider} />
          <p className="text-sm text-muted">
            {formatPrice(slider[0]!)} – {formatPrice(slider[1]!)}
          </p>
        </div>
      </Section>

      <Section title="Tabs · Accordion">
        <Tabs defaultValue="a">
          <TabsList>
            <TabsTrigger value="a">Описание</TabsTrigger>
            <TabsTrigger value="b">Удобства</TabsTrigger>
          </TabsList>
          <TabsContent value="a">Tab A content</TabsContent>
          <TabsContent value="b">Tab B content</TabsContent>
        </Tabs>
        <Accordion type="single" collapsible>
          <AccordionItem value="1">
            <AccordionTrigger>Где</AccordionTrigger>
            <AccordionContent>District picker content</AccordionContent>
          </AccordionItem>
          <AccordionItem value="2">
            <AccordionTrigger>Комнаты</AccordionTrigger>
            <AccordionContent>Rooms picker content</AccordionContent>
          </AccordionItem>
        </Accordion>
      </Section>

      <Section title="Dialog · Drawer">
        <div className="flex flex-wrap gap-2">
          <Button type="button" onClick={() => setDialogOpen(true)}>
            Open dialog
          </Button>
          <Button type="button" variant="secondary" onClick={() => setDrawerOpen(true)}>
            Open drawer
          </Button>
          <Button type="button" variant="ghost" onClick={() => toast.success("Toast restyled")}>
            Toast
          </Button>
        </div>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent title="More filters">
            <DialogHeader>
              <DialogTitle>More filters</DialogTitle>
            </DialogHeader>
            <DialogBody>Scrollable dialog body</DialogBody>
            <DialogFooter>
              <Button className="w-full" onClick={() => setDialogOpen(false)}>
                Показать 24
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        <Drawer open={drawerOpen} onOpenChange={setDrawerOpen}>
          <DrawerContent title="Mobile drawer">
            <DrawerHeader>
              <DrawerTitle>Mobile drawer</DrawerTitle>
            </DrawerHeader>
            <DrawerBody>Drawer body with sticky CTA</DrawerBody>
            <DrawerFooter>
              <Button className="w-full" onClick={() => setDrawerOpen(false)}>
                Показать
              </Button>
            </DrawerFooter>
          </DrawerContent>
        </Drawer>
      </Section>

      <Section title="Inputs" note="error · helper · disabled · long KK/RU">
        <div className="grid gap-3 md:grid-cols-2">
          <Input label="Имя" placeholder="Айгерим" helper="Helper text" />
          <Input label="Email" error="Некорректный email" defaultValue="bad@" />
          <Input label="Disabled" disabled defaultValue="Locked" />
          <PriceInput label="Цена" value={price} onChange={setPrice} />
          <PhoneInput label="Телефон" value={phone} onChange={setPhone} />
          <Textarea label="Описание" value={text} onChange={(e) => setText(e.target.value)} maxLength={120} />
        </div>
      </Section>

      <Section title="Filter pills">
        <div className="no-scrollbar flex gap-2 overflow-x-auto">
          <FilterPill active>Район · 2</FilterPill>
          <FilterPill>Комнаты</FilterPill>
          <FilterPill active count={3}>
            <Setting4 size={16} color="currentColor" />
            Ещё
          </FilterPill>
          <FilterPill withChevron={false}>
            <SearchNormal1 size={16} color="currentColor" />
            Найти
          </FilterPill>
        </div>
      </Section>

      <Section title="SearchBar">
        <SearchBar />
      </Section>

      <Section title="ListingCard">
        <div className="max-w-sm">
          <ClientListingCard listing={card} />
        </div>
      </Section>

      <Section title="Lightbox">
        <Button type="button" onClick={() => setGalleryOpen(true)}>
          Open gallery
        </Button>
        <GalleryLightbox
          open={galleryOpen}
          onOpenChange={setGalleryOpen}
          photos={galleryPhotos}
          index={galleryIndex}
          onIndexChange={setGalleryIndex}
          listingId={card.id}
          title={card.title}
          onShare={() => toast.success("Shared")}
        />
      </Section>
    </>
  );

  return (
    <div className="mx-auto max-w-[1280px] space-y-8 px-4 py-8 md:px-6 xl:px-8">
      <div>
        <h1 className="text-[28px] font-bold text-ink">UI polish showcase</h1>
        <p className="text-sm text-muted">
          Review surface for rule 07. Open at /ru/dev/ui · hidden in production.
        </p>
      </div>
      <div className="space-y-6 rounded-[24px] bg-canvas p-4 md:p-6">{controls}</div>
    </div>
  );
}
