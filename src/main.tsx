import { render } from "preact";
import { App } from "./app.tsx";
import "./stijl.css";

const plek = document.getElementById("app");
if (plek) render(<App />, plek);

// De service worker bewaart de app, zodat Panklaar ook zonder bereik opent.
if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => undefined);
  });
}
