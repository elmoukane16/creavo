/** The shop's language is unknown here, so both are shown. */
export default function ShopNotFound() {
  return (
    <main data-storefront-page className="grid min-h-dvh place-items-center bg-cream px-6 text-center">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight" lang="fr">Cette boutique est fermée</h1>
        <p className="mt-2 text-muted" lang="fr">Elle n&apos;existe pas ou n&apos;est pas ouverte en ce moment.</p>
        <p className="mt-6 text-muted" lang="en">This shop is closed. It does not exist or is not open right now.</p>
      </div>
    </main>
  );
}
