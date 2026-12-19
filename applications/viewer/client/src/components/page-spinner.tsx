/** Shown while a lazily loaded screen downloads, in place of a blank page. */
export function PageSpinner() {
  return (
    <div
      role="status"
      aria-label="Loading"
      className="flex min-h-[40dvh] items-center justify-center"
    >
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-line border-t-accent motion-reduce:animate-none" />
    </div>
  );
}
