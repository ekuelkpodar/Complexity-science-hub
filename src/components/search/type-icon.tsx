import { Atom, BookOpen, FlaskConical, History, Layers, Quote, User } from "lucide-react";
import type { SearchDocType } from "@/types";

const ICONS = { concept: Atom, domain: Layers, researcher: User, history: History, originator: Quote, simulation: FlaskConical, learning: BookOpen };

export function TypeIcon({ type, className }: { type: SearchDocType; className?: string }) {
  const Icon = ICONS[type];
  return <Icon aria-hidden className={className ?? "size-4"} />;
}
