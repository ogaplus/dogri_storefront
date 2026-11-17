/** Shown while a product page loads. */
export default function ProductLoading() {
  return (
    <div className="container-premium py-6 md:py-10" aria-busy="true" aria-label="Loading product">
      <div className="skeleton mb-6 h-3 w-48" />
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-14 xl:gap-20">
        <div className="skeleton aspect-[3/4]" />
        <div className="space-y-4">
          <div className="skeleton h-3 w-24" />
          <div className="skeleton h-6 w-3/4" />
          <div className="skeleton h-5 w-28" />
          <div className="flex gap-2 pt-6">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="skeleton h-10 w-12" />
            ))}
          </div>
          <div className="skeleton mt-6 h-12 w-full" />
          <div className="skeleton h-12 w-full" />
        </div>
      </div>
    </div>
  );
}
