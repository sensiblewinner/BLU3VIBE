import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

const splashStart = Date.now();
const MIN_SPLASH_MS = 1600; // let the loading bar animation finish

const root = createRoot(document.getElementById("root")!);
root.render(<App />);

// Hide splash after React paints AND the minimum display time has elapsed
requestAnimationFrame(() => {
  requestAnimationFrame(() => {
    const elapsed = Date.now() - splashStart;
    const remaining = Math.max(0, MIN_SPLASH_MS - elapsed);
    setTimeout(() => {
      const splash = document.getElementById("splash");
      if (splash) {
        splash.classList.add("hidden");
        splash.addEventListener("transitionend", () => splash.remove(), { once: true });
      }
    }, remaining);
  });
});
