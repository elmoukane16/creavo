"use client";

import * as React from "react";
import { wayOut } from "@/components/layout/app-boundary";

/** A fault inside one page. The screen it shows is the one of lib/recovery. */
export default function PageError({ error }: { error: Error }) {
  React.useEffect(() => wayOut(error), [error]);
  return <div data-failed className="min-h-64" />;
}
