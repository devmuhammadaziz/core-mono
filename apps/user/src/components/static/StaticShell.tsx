type Props = {
  title: string;
  children: React.ReactNode;
};

export function StaticShell({ title, children }: Props) {
  return (
    <div className="mx-auto max-w-[800px] space-y-6 px-4 py-10 md:px-6">
      <h1 className="text-[28px] font-bold tracking-[-0.02em] text-ink md:text-[34px]">
        {title}
      </h1>
      <div className="space-y-4 text-sm leading-6 text-muted">{children}</div>
    </div>
  );
}
