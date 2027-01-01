"use client";

export default function ShopError({ reset }: { reset: () => void }) {
  return (
    <main data-storefront-page className="grid min-h-dvh place-items-center bg-cream px-6 text-center">
      <div>
        <h1 className="text-xl font-semibold" lang="fr">La boutique ne répond pas.</h1>
        <p className="mt-2 text-muted" lang="en">The shop is not responding.</p>
        <button type="button" onClick={reset} className="mt-6 min-h-12 rounded-lg bg-ink px-6 font-semibold text-white">Réessayer / Try again</button>
      </div>
    </main>
  );
}
