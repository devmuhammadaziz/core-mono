"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { ListingHistory, ListingOverview, ListingOwner, ListingPhotos } from "@/components/listings/ListingPanels";
import { ConfirmDialog } from "@/components/console/ConfirmDialog";
import { ReasonDialog } from "@/components/console/ReasonDialog";
import { Button } from "@/components/ui/Button";
import { Sheet, SheetContent } from "@/components/ui/Sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/Tabs";
import { messageOf } from "@/lib/api-error";
import { bffJson } from "@/lib/bff-client";
import { readAuditPage, readListingDetail } from "@/lib/readers";

export function ListingSheet({
  id,
  open,
  onOpenChange,
  onChanged,
}: {
  id: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onChanged: () => void;
}) {
  const [tab, setTab] = useState("overview");
  const [reasonOpen, setReasonOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const detail = useQuery({
    queryKey: ["listing", id],
    enabled: open && Boolean(id),
    queryFn: async () => {
      const data = readListingDetail(await bffJson<unknown>(`listings/${id}`));
      if (!data) throw new Error("Listing was not usable");
      return data;
    },
  });
  const history = useQuery({
    queryKey: ["listing-history", id],
    enabled: open && tab === "history" && Boolean(id),
    queryFn: async () => {
      const page = readAuditPage(await bffJson<unknown>(`audit?targetType=listing&q=${id}&limit=20`));
      if (!page) throw new Error("History was not usable");
      return page.data;
    },
  });
  const listing = detail.data;

  async function act(kind: "approve" | "reject" | "withdraw" | "delete", reason?: string) {
    if (!id) return;
    setBusy(kind);
    try {
      if (kind === "delete") await bffJson(`listings/${id}`, { method: "DELETE" });
      else if (kind === "reject") await bffJson(`listings/${id}/reject`, { method: "POST", body: JSON.stringify({ reason }) });
      else await bffJson(`listings/${id}/${kind}`, { method: "POST" });
      toast.success(kind === "approve" ? "Approved" : kind === "reject" ? "Rejected" : kind === "withdraw" ? "Withdrawn" : "Deleted");
      setReasonOpen(false);
      setConfirmDelete(false);
      onChanged();
      if (kind === "delete") onOpenChange(false);
      else void detail.refetch();
    } catch (error) {
      toast.error(messageOf(error, "Could not update the listing"));
    } finally {
      setBusy(null);
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent title={listing?.code ?? "Listing"} description="Overview, photos, owner, and moderation history.">
        {detail.isLoading ? <p className="text-sm text-muted">Loading listing…</p> : null}
        {detail.isError ? <p className="text-sm text-danger">{messageOf(detail.error, "Could not load the listing")}</p> : null}
        {listing ? (
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap gap-2">
              {listing.status === "PENDING_REVIEW" ? <Button size="sm" loading={busy === "approve"} onClick={() => void act("approve")}>Approve</Button> : null}
              {listing.status === "PENDING_REVIEW" || listing.status === "PUBLISHING" ? <Button size="sm" variant="danger" onClick={() => setReasonOpen(true)}>Reject</Button> : null}
              {listing.status === "PENDING_REVIEW" || listing.status === "PUBLISHING" || listing.status === "ACTIVE" ? (
                <Button size="sm" variant="secondary" loading={busy === "withdraw"} onClick={() => void act("withdraw")}>Withdraw</Button>
              ) : null}
              <Button size="sm" variant="ghost" onClick={() => setConfirmDelete(true)}>Delete</Button>
            </div>
            <Tabs value={tab} onValueChange={setTab}>
              <TabsList>
                <TabsTrigger value="overview">Overview</TabsTrigger>
                <TabsTrigger value="photos">Photos</TabsTrigger>
                <TabsTrigger value="owner">Owner</TabsTrigger>
                <TabsTrigger value="history">History</TabsTrigger>
              </TabsList>
              <TabsContent value="overview"><ListingOverview listing={listing} /></TabsContent>
              <TabsContent value="photos"><ListingPhotos id={listing.id} count={listing.photoCount} /></TabsContent>
              <TabsContent value="owner"><ListingOwner listing={listing} /></TabsContent>
              <TabsContent value="history"><ListingHistory events={history.data ?? []} loading={history.isLoading} error={history.isError} /></TabsContent>
            </Tabs>
          </div>
        ) : null}
        <ReasonDialog open={reasonOpen} onOpenChange={setReasonOpen} title="Reject listing" description="The landlord receives this reason in Telegram." loading={busy === "reject"} onSubmit={(reason) => void act("reject", reason)} />
        <ConfirmDialog open={confirmDelete} onOpenChange={setConfirmDelete} title="Delete listing" description="The listing is hidden from the site." confirmLabel="Delete" danger loading={busy === "delete"} onConfirm={() => void act("delete")} />
      </SheetContent>
    </Sheet>
  );
}
