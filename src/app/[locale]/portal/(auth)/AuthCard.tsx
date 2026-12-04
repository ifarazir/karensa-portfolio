export default function AuthCard({
  title,
  lead,
  children,
}: {
  title: string;
  lead?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="p-card p-6 shadow-sm sm:p-8">
      <h1 className="text-xl font-bold">{title}</h1>
      {lead && <p className="mt-2 text-sm leading-7 text-muted-foreground">{lead}</p>}
      <div className="mt-6">{children}</div>
    </div>
  );
}
