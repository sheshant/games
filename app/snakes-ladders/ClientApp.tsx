"use client";

import dynamic from "next/dynamic";

// Firebase sign-in and the live room only run in the browser.
const App = dynamic(() => import("./App"), { ssr: false });

export default function ClientApp() {
  return <App />;
}
