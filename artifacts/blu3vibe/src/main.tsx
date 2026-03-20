import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

const splashStart = Date.now();
const MIN_SPLASH_MS = 1400;

const root = createRoot(document.getElementById("root")!);
root.render(<App />);

// Dismiss the splash after React paints AND the minimum display time has elapsed.
// Falls back to the inline <script> hard-timeout in index.html if this never runs.
requestAnimationFrame(() => {
  requestAnimationFrame(() => {
    const elapsed = Date.now() - splashStart;
    const remaining = Math.max(0, MIN_SPLASH_MS - elapsed);
    setTimeout(() => {
      // Use the shared helper defined in index.html (avoids class-name conflicts)
      if (typeof (window as unknown as { __dismissSplash?: () => void }).__dismissSplash === 'function') {
        (window as unknown as { __dismissSplash: () => void }).__dismissSplash();
      }
    }, remaining);
  });
});
