import type { Metadata, Viewport } from "next";
import { Baloo_2 } from "next/font/google";
import ClientApp from "./ClientApp";
import BackLink from "../BackLink";
import styles from "./sl.module.css";

// A friendly, heavy display face from Ek Type, an Indian type foundry: fits the game's roots in Moksha Patam.
const baloo = Baloo_2({
  variable: "--font-game",
  subsets: ["latin"],
  weight: ["600", "700", "800"],
});

export const metadata: Metadata = {
  title: "Snakes & Ladders: play a friend online",
  description: "Sign in with Google, share a 6-digit code and race a friend to square 100.",
};

export const viewport: Viewport = {
  themeColor: "#143323",
};

export default function Page() {
  return (
    <main className={`${baloo.variable} ${styles.page}`}>
      <BackLink />
      <ClientApp />
    </main>
  );
}
