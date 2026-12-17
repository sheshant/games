"use client";

import dynamic from "next/dynamic";

// The board is random and scores live in localStorage, so render the game in the browser only.
const Game = dynamic(() => import("./Game"), { ssr: false });

export default function ClientGame() {
  return <Game />;
}
