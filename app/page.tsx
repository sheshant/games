import Link from "next/link";
import styles from "./hub.module.css";
import SnakesScreen from "./snakes-ladders/SnakesScreen";

/** Set by `npm run build:app`: the iOS and Android apps open straight into Snakes & Ladders. */
const IN_APP = process.env.NEXT_PUBLIC_BUILD_TARGET === "app";

export default function Home() {
  if (IN_APP) return <SnakesScreen inApp />;
  return (
    <main className={styles.hub}>
      <header className={styles.head}>
        <a className={styles.home} href="https://sheshant.github.io/">
          Sheshant Singh
        </a>
        <h1 className={styles.title}>Games</h1>
        <p className={styles.lede}>Small browser games I&apos;ve built. No downloads, and they work on phones too.</p>
      </header>

      <ul className={styles.cards}>
        <li>
          <Link href="/snakes-ladders" className={styles.card}>
            <svg viewBox="0 0 200 120" className={styles.art} aria-hidden>
              <rect width="200" height="120" fill="#efe6d0" />
              {Array.from({ length: 30 }, (_, i) => (
                <rect key={i} x={(i % 10) * 20} y={Math.floor(i / 10) * 40} width="20" height="40"
                  fill={(i + Math.floor(i / 10)) % 2 ? "#e0d0ad" : "#efe6d0"} />
              ))}
              <path d="M150 15 q -25 20 -5 40 t -10 45" stroke="#2f8a7e" strokeWidth="11" fill="none" strokeLinecap="round" />
              <circle cx="150" cy="15" r="9" fill="#2f8a7e" />
              <g stroke="#9a6b22" strokeWidth="4" strokeLinecap="round">
                <line x1="40" y1="110" x2="80" y2="15" />
                <line x1="56" y1="116" x2="96" y2="21" />
              </g>
              <g stroke="#c99a3e" strokeWidth="3">
                {[0.15, 0.35, 0.55, 0.75, 0.95].map((t) => (
                  <line key={t} x1={40 + 40 * t} y1={110 - 95 * t} x2={56 + 40 * t} y2={116 - 95 * t} />
                ))}
              </g>
            </svg>
            <span className={styles.cardText}>
              <strong>Snakes &amp; Ladders</strong>
              <span>Play a friend online. Sign in with Google, share a code, race to 100.</span>
            </span>
          </Link>
        </li>
        <li>
          {/* Taash is its own site (it has its own game server), so this is a plain link. */}
          <a href="https://sheshant.github.io/cards/" className={styles.card}>
            <svg viewBox="0 0 200 120" className={styles.art} aria-hidden>
              <rect width="200" height="120" fill="#5c1624" />
              {[
                [-27, "#c4312b", "♦"],
                [-9, "#1c1a17", "♣"],
                [9, "#c4312b", "♥"],
                [27, "#1c1a17", "♠"],
              ].map(([r, c, suit]) => (
                <g key={r as number} transform={`translate(100 128) rotate(${r})`}>
                  <rect x="-22" y="-100" width="44" height="64" rx="5" fill="#f6efe0" stroke="#3a0c16" strokeWidth="1.5" />
                  <text x="0" y="-58" textAnchor="middle" fontSize="26" fill={c as string}>{suit}</text>
                </g>
              ))}
            </svg>
            <span className={styles.cardText}>
              <strong>Taash</strong>
              <span>Callbreak with three friends online, with or without bidding. Hearts, Teen Patti and Rummy to follow.</span>
            </span>
          </a>
        </li>
        <li>
          <Link href="/starforge" className={styles.card}>
            <svg viewBox="0 0 200 120" className={styles.art} aria-hidden>
              <rect width="200" height="120" fill="#12304f" />
              {[
                [45, 40, "#d48a5f"],
                [100, 40, "#e2553f"],
                [155, 40, "#ffc248"],
                [45, 88, "#fff1a8"],
                [100, 88, "#6fd8c9"],
                [155, 88, "#b49bff"],
              ].map(([x, y, c]) => (
                <circle key={`${x}${y}`} cx={x} cy={y} r="19" fill={c as string} />
              ))}
            </svg>
            <span className={styles.cardText}>
              <strong>Starforge</strong>
              <span>A solo fusion puzzle. Slide matching matter together, from dust to a galaxy.</span>
            </span>
          </Link>
        </li>
      </ul>
    </main>
  );
}
