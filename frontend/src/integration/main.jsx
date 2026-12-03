import React from "react";
import { createRoot } from "react-dom/client";
import IntegrationTest from "./IntegrationTest.jsx";
import "./integration.css";

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <IntegrationTest />
  </React.StrictMode>
);
