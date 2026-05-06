"use client";

import { useEffect } from "react";

export default function BodyWrapper({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    // This ensures the body class is applied only on the client side
    document.body.className = "min-h-full flex flex-col";
  }, []);

  return <>{children}</>;
}
