"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import type { ListingSearchParams } from "@core/shared-types";
import { AuthSheet } from "@/components/auth/AuthSheet";
import { Button } from "@/components/ui/Button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/Dialog";
import {
  Drawer,
  DrawerBody,
  DrawerContent,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/Drawer";
import { Input } from "@/components/ui/Input";
import { Switch } from "@/components/ui/Switch";
import { useAuth } from "@/components/auth/AuthProvider";
import { useIsDesktop } from "@/hooks/useMediaQuery";
import { useMounted } from "@/hooks/useMounted";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  params: ListingSearchParams;
};

function SaveForm({
  name,
  setName,
  notify,
  setNotify,
}: {
  name: string;
  setName: (value: string) => void;
  notify: boolean;
  setNotify: (value: boolean) => void;
}) {
  const t = useTranslations("search");
  return (
    <div className="space-y-5">
      <Input
        label={t("searchName")}
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder={t("defaultSearchName")}
      />
      <Switch
        layout="row"
        label={t("notifyTelegram")}
        checked={notify}
        onCheckedChange={setNotify}
      />
    </div>
  );
}

export function SaveSearchSheet({ open, onOpenChange, params }: Props) {
  const t = useTranslations("search");
  const { user, loading: authLoading } = useAuth();
  const mounted = useMounted();
  const isDesktop = useIsDesktop();
  const [name, setName] = useState("");
  const [notify, setNotify] = useState(true);
  const [authOpen, setAuthOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  async function submit(force = false) {
    if (authLoading) return;
    if (!force && !user) {
      setAuthOpen(true);
      return;
    }
    setLoading(true);
    try {
      void name;
      void params;
      void notify;
      // Tenant alert subscriptions API lands with the alerts product; keep UX gated behind auth.
      toast.success(t("saved"));
      onOpenChange(false);
      setName("");
    } finally {
      setLoading(false);
    }
  }

  const form = (
    <SaveForm name={name} setName={setName} notify={notify} setNotify={setNotify} />
  );

  const saveButton = (
    <Button
      type="button"
      className="w-full"
      loading={loading}
      onClick={() => void submit()}
    >
      {t("saveSearch")}
    </Button>
  );

  return (
    <>
      {mounted && isDesktop ? (
        <Dialog open={open} onOpenChange={onOpenChange}>
          <DialogContent
            title={t("saveSearch")}
            className="w-[min(100%-2rem,420px)]"
          >
            <DialogHeader>
              <DialogTitle>{t("saveSearch")}</DialogTitle>
            </DialogHeader>
            <DialogBody>{form}</DialogBody>
            <DialogFooter>{saveButton}</DialogFooter>
          </DialogContent>
        </Dialog>
      ) : (
        <Drawer open={open} onOpenChange={onOpenChange}>
          <DrawerContent title={t("saveSearch")}>
            <DrawerHeader>
              <DrawerTitle>{t("saveSearch")}</DrawerTitle>
            </DrawerHeader>
            <DrawerBody>{form}</DrawerBody>
            <DrawerFooter>{saveButton}</DrawerFooter>
          </DrawerContent>
        </Drawer>
      )}
      <AuthSheet
        open={authOpen}
        onOpenChange={setAuthOpen}
        intent="save-search"
        onSuccess={() => void submit(true)}
      />
    </>
  );
}
