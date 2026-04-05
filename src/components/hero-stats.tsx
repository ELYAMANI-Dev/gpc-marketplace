export function HeroStats() {
  const stats = [
    { label: "Accounts Listed", value: "2,500+" },
    { label: "Verified Sellers", value: "840+" },
    { label: "Successful Trades", value: "12,000+" },
    { label: "Avg. Transfer Time", value: "< 2hrs" },
  ];

  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      {stats.map((stat) => (
        <div
          key={stat.label}
          className="rounded-xl border border-border bg-card p-4 text-center"
        >
          <p className="text-2xl font-bold text-primary">{stat.value}</p>
          <p className="mt-1 text-xs text-muted">{stat.label}</p>
        </div>
      ))}
    </div>
  );
}
