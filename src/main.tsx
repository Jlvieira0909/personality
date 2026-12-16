import { createRoot } from "react-dom/client";
import App from "./App";
import "@fontsource/arsenal/400.css";
import "@fontsource/arsenal/700.css";
import "@fontsource/anton/400.css";
import "@fontsource/alfa-slab-one/400.css";
import "@fontsource/jost/800.css";
import "@fontsource/libre-franklin/800.css";
import "@fontsource/noto-serif/900.css";
import "./style.css";
import "./flair.css";

createRoot(document.getElementById("root")!).render(<App />);

if ("serviceWorker" in navigator && import.meta.env.PROD) {
  navigator.serviceWorker.register("./sw.js");
  navigator.serviceWorker.ready.then(async (reg) => {
    await document.fonts.ready;
    const assets = performance
      .getEntriesByType("resource")
      .map((r) => r.name)
      .filter((u) => u.startsWith(location.origin));
    reg.active?.postMessage([location.href, ...assets]);
  });
}
