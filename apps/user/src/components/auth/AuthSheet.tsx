"use client";

import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "@/i18n/routing";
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
import type { PublicUser } from "@/lib/auth";
import { AuthPanel } from "./AuthPanel";

type AuthSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  intent?: "favorite" | "post" | "contact" | "default" | "save-search";
  onSuccess?: () => void;
};

export function AuthSheet({
  open,
  onOpenChange,
  intent = "default",
  onSuccess,
}: AuthSheetProps) {
  const t = useTranslations("auth");
  const locale = useLocale();
  const router = useRouter();
  const mounted = useMounted();
  const isDesktop = useIsDesktop();
  const nextPath = intent === "post" ? `/${locale}/post` : undefined;

  function finish(user: PublicUser | null) {
    onOpenChange(false);
    if (!user || !user.onboardingCompleted) {
      router.push("/onboarding");
      return;
    }
    if (onSuccess) {
      onSuccess();
      return;
    }
    if (intent === "post") router.push("/post");
  }

  if (!mounted) return null;

  const body = open ? <AuthPanel nextPath={nextPath} onAuthenticated={finish} /> : null;

  if (isDesktop) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent title={t("title")} description={t(`intents.${intent}`)} className="w-[min(100%-2rem,440px)]">
          <DialogHeader>
            <DialogTitle>{t("title")}</DialogTitle>
            <p className="mt-1 text-sm text-muted">{t(`intents.${intent}`)}</p>
          </DialogHeader>
          <DialogBody>{body}</DialogBody>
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
        <DrawerBody>{body}</DrawerBody>
      </DrawerContent>
    </Drawer>
  );
}
