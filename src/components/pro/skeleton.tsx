/**
 * What a page shows the instant it is opened, while its data is fetched:
 * grey blocks in the shape of a title and a list of cards.
 */
export function PageSkeleton({ hero = false }: { hero?: boolean }) {
  return (
    <div role="status" aria-label="Kraunama" className="flex flex-col gap-3">
      <div className="pb-4">
        <div className="pro-skel h-9 w-48 md:h-10 md:w-64" />
        <div className="pro-skel mt-2 h-4 w-56" />
      </div>
      {hero && <div className="pro-skel h-56 rounded-3xl" />}
      <div className="pro-skel h-24" />
      <div className="pro-skel h-24" />
      <div className="pro-skel h-24 opacity-70" />
      <div className="pro-skel h-24 opacity-40" />
    </div>
  );
}
