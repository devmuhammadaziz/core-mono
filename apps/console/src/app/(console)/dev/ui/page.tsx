import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ControlShowcase } from "@/components/dev/ControlShowcase";
import { EmptyState } from "@/components/console/EmptyState";
import { PageHeader } from "@/components/console/PageHeader";
import { Button } from "@/components/ui/Button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/Tabs";

export const metadata: Metadata = { title: "UI showcase" };

export default function DevUiPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="UI showcase" description="Console controls in the light theme. This route is not available in production." />
      <Tabs defaultValue="controls">
        <TabsList>
          <TabsTrigger value="controls">Controls</TabsTrigger>
          <TabsTrigger value="empty">Empty</TabsTrigger>
        </TabsList>
        <TabsContent value="controls">
          <ControlShowcase />
        </TabsContent>
        <TabsContent value="empty">
          <div className="rounded-2xl border border-border bg-surface">
            <EmptyState title="No rows" description="Empty, loading, and error states use the same surface." action={<Button size="sm">Reset filters</Button>} />
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
