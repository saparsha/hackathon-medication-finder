export function Loader({ label = "Loading" }: { label?: string }) {
  const dots = [0, 120, 240];
  return (
    <div className="flex items-center gap-2 text-brand-dark text-sm">
      {dots.map((delay) => (
        <span
          key={delay}
          className="inline-block h-2 w-2 animate-ping rounded-full bg-brand-dark"
          style={{ animationDelay: `${delay}ms` }}
        />
      ))}
      <span>{label}</span>
    </div>
  );
}
