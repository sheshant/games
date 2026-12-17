import type { Metadata, Viewport } from "next";
import SnakesScreen from "./SnakesScreen";

export const metadata: Metadata = {
  title: "Snakes & Ladders: play a friend online",
  description: "Sign in with Google, share a 6-digit code and race a friend to square 100.",
};

export const viewport: Viewport = {
  themeColor: "#143323",
};

export default function Page() {
  return <SnakesScreen />;
}
