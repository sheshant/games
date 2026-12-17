import Link from "next/link";
import styles from "./hub.module.css";

/** Small link back to the games list, shown at the top of each game. */
export default function BackLink() {
  return (
    <nav className={styles.back}>
      <Link href="/">All games</Link>
    </nav>
  );
}
