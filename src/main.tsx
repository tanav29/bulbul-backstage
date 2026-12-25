import { createRoot } from "react-dom/client";
import App from "./Workspace";
import "@fontsource-variable/bricolage-grotesque";
import "@fontsource-variable/dm-sans";
import "./styles.css";

createRoot(document.getElementById("root") as HTMLElement).render(<App />);
