/** Shown inside an open shop, so the header and search are still there. */
export default function ShopPageNotFound() {
  return (
    <div className="px-6 py-20 text-center">
      <h1 className="text-xl font-semibold" lang="fr">Ce produit ou cette page n&apos;est plus disponible.</h1>
      <p className="mt-2 text-muted" lang="en">This product or page is no longer available.</p>
    </div>
  );
}
