import { useEffect, useState, type ReactNode } from "react";
import { Modal } from "./Modal";

interface SidePanelProps {
  side: "left" | "right";
  open: boolean;
  onClose: () => void;
  children: ReactNode;
}

export function SidePanel({ side, open, onClose, children }: SidePanelProps) {
  const [query] = useState(() => window.matchMedia(side === "left" ? "(max-width: 1050px)" : "(max-width: 880px)"));
  const [compact, setCompact] = useState(query.matches);

  useEffect(() => {
    const resize = () => setCompact(query.matches);
    query.addEventListener("change", resize);
    return () => query.removeEventListener("change", resize);
  }, [query]);

  if (compact) return (
    <Modal open={open} onClose={onClose} title={side === "left" ? "Library" : "Line direction"}>
      {open && children}
    </Modal>
  );

  return <aside className={`sidebar ${side}`}>{children}</aside>;
}
