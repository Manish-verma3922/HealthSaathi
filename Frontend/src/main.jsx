import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";

import "./index.css";
import App from "./App.jsx";
import { watchGlobalErrors } from "./utils/reportError.js";
import { initTranslate } from "./utils/translate.js";
import { registerServiceWorker, watchInstallPrompt } from "./utils/installApp.js";

watchGlobalErrors();
// Translates the whole site into the language the visitor picked (Navbar → language menu).
initTranslate();
// The site can be installed like an app and shows an offline page without internet.
watchInstallPrompt();
registerServiceWorker();

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
