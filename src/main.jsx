import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import BurritoBearSim from "./index";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <BurritoBearSim />
  </StrictMode>
);
