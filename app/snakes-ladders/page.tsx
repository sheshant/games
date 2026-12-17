import type { Metadata } from "next";
import ClientApp from "./ClientApp";
import BackLink from "../BackLink";

export const metadata: Metadata = {
  title: "Snakes & Ladders: play a friend online",
  description: "Sign in with Google, share a 6-digit code and race a friend to square 100.",
};

export default function Page() {
  return (
    <main>
      <BackLink />
      <ClientApp />
    </main>
  );
}
