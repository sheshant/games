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

/** The whole game screen. The phone apps leave out the link back to the website's games list. */
export default function SnakesScreen({ inApp = false }: { inApp?: boolean }) {
  return (
    <main className={`${baloo.variable} ${styles.page} ${inApp ? styles.inApp : ""}`}>
      {!inApp && <BackLink />}
      <ClientApp />
    </main>
  );
}
