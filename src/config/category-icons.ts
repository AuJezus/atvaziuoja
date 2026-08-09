import {
  Armchair,
  CircleHelp,
  Hammer,
  PaintRoller,
  PlugZap,
  ShowerHead,
  Sparkles,
  Trees,
  type LucideIcon,
} from "lucide-react";
import type { CategoryId } from "@/config/catalog";

export const categoryIcons: Record<CategoryId, LucideIcon> = {
  santechnikas: ShowerHead,
  elektrikas: PlugZap,
  baldininkas: Armchair,
  dazytojas: PaintRoller,
  meistras: Hammer,
  valymas: Sparkles,
  sodas: Trees,
  nezinau: CircleHelp,
};
