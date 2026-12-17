import type { CapacitorConfig } from "@capacitor/cli";

// The iOS and Android apps wrap the static "app" build of this site (npm run build:app).
const config: CapacitorConfig = {
  appId: "io.github.sheshant.snakesladders",
  appName: "Snakes & Ladders",
  webDir: "out",
  backgroundColor: "#143323",
  plugins: {
    // Light status-bar icons on the dark green game.
    SystemBars: {
      style: "DARK",
    },
    FirebaseAuthentication: {
      // Sign in natively, then hand the Google token to the Firebase JS SDK the game already uses.
      skipNativeAuth: true,
      providers: ["google.com"],
    },
  },
};

export default config;
