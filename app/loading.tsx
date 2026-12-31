export default function Loading(){
  return (
    <div role="status" className="mx-auto w-full max-w-6xl px-4 py-8 md:px-6">
      <p className="text-sm font-semibold">A abrir…</p>
      <div aria-hidden className="mt-4 space-y-4 motion-safe:animate-pulse">
        <div className="h-4 w-1/3 rounded bg-surface-3" />
        <div className="h-36 rounded-xl bg-surface-2" />
        <div className="h-16 rounded-xl bg-surface-2" />
      </div>
    </div>
  );
}
