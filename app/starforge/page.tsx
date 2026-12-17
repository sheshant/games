import type { Metadata } from "next";
import BackLink from "../BackLink";
import ClientGame from "./ClientGame";
import styles from "./starforge.module.css";

export const metadata: Metadata = {
  title: "Starforge: a fusion puzzle",
  description: "Slide matching matter together and forge your way from dust to a galaxy.",
};

export default function Page() {
  return (
    <>
      <BackLink />
      <main className={styles.page}>
        <ClientGame />
      </main>
    </>
  );
}
