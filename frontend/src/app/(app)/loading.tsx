export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Chargement" className="animate-pulse space-y-6 motion-reduce:animate-none">
      <div className="h-10 w-56 rounded-md bg-line-soft" />
      <div className="h-64 rounded-lg bg-line-soft" />
      <div className="h-40 rounded-lg bg-line-soft" />
    </div>
  );
}
