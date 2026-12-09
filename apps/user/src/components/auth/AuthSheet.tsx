"use client";

import { useTranslations } from "next-intl";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/Dialog";
import {
  Drawer,
  DrawerBody,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/Drawer";
import { useIsDesktop } from "@/hooks/useMediaQuery";
import { useMounted } from "@/hooks/useMounted";
import { GoogleButton } from "./GoogleButton";
import { TelegramButton } from "./TelegramButton";
import { EmailForm } from "./EmailForm";

type AuthSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  intent?: "favorite" | "post" | "contact" | "default" | "save-search";
  onSuccess?: () => void;
};

function AuthBody({ onDone }: { onDone: () => void }) {
  const t = useTranslations("auth");
  return (
    <div className="space-y-4 pb-2">
      <GoogleButton onSuccess={onDone} />
      <TelegramButton onSuccess={onDone} />
      <div className="flex items-center gap-3 text-xs uppercase tracking-wide text-muted">
        <span className="h-px flex-1 bg-border" />
        {t("or")}
        <span className="h-px flex-1 bg-border" />
      </div>
      <EmailForm onSuccess={onDone} />
      <p className="text-xs leading-5 text-muted">{t("legal")}</p>
    </div>
  );
}

export function AuthSheet({
  open,
  onOpenChange,
  intent = "default",
  onSuccess,
}: AuthSheetProps) {
  const t = useTranslations("auth");
  const mounted = useMounted();
  const isDesktop = useIsDesktop();

  function done() {
    onOpenChange(false);
    onSuccess?.();
  }

  if (!mounted) return null;

  if (isDesktop) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent title={t("title")} description={t(`intents.${intent}`)} className="w-[min(100%-2rem,440px)]">
          <DialogHeader>
            <DialogTitle>{t("title")}</DialogTitle>
            <p className="mt-1 text-sm text-muted">{t(`intents.${intent}`)}</p>
          </DialogHeader>
          <DialogBody>
            <AuthBody onDone={done} />
          </DialogBody>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent title={t("title")} description={t(`intents.${intent}`)}>
        <DrawerHeader>
          <DrawerTitle>{t("title")}</DrawerTitle>
          <p className="mt-1 text-sm text-muted">{t(`intents.${intent}`)}</p>
        </DrawerHeader>
        <DrawerBody>
          <AuthBody onDone={done} />
        </DrawerBody>
      </DrawerContent>
    </Drawer>
  );
}
