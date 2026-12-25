import { createRoot } from "react-dom/client";
import App from "./Workspace";
import "./workspace.css";

createRoot(document.getElementById("root") as HTMLElement).render(<App />);
