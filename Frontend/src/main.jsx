import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";

import "./index.css";
import App from "./App.jsx";
import { watchGlobalErrors } from "./utils/reportError.js";
import { initTranslate } from "./utils/translate.js";

watchGlobalErrors();
// Translates the whole site into the language the visitor picked (Navbar → language menu).
initTranslate();

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
