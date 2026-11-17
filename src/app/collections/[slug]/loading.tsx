/** Shown while a collection page loads. */
export default function CollectionLoading() {
  return (
    <div aria-busy="true" aria-label="Loading products">
      <div className="container-premium py-8 md:py-10">
        <div className="skeleton mb-6 h-3 w-40" />
        <div className="skeleton mx-auto mb-10 h-8 w-56" />
        <div className="grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-4 md:grid-cols-3 lg:ml-[280px] lg:gap-x-[22px] lg:gap-y-10 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i}>
              <div className="skeleton mb-3 aspect-[4/5]" />
              <div className="skeleton mx-auto mb-2 h-3 w-3/4" />
              <div className="skeleton mx-auto h-3 w-1/3" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
