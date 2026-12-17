import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft, FolderSearch, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { reveal } from "./motion";

type NotFoundStateProps = { title: string; children: ReactNode; backTo: string; backLabel: string; icon?: LucideIcon };

/** Clear "not found" state for an unknown project, dependency or route id, with a way back. */
const NotFoundState = ({ title, children, backTo, backLabel, icon: Icon = FolderSearch }: NotFoundStateProps) => (
  <motion.section {...reveal(0)} className="app-panel mx-auto mt-6 flex max-w-xl flex-col items-center px-6 py-14 text-center">
    <span className="mb-6 flex h-14 w-14 items-center justify-center rounded-2xl bg-accent/15 text-accent ring-1 ring-accent/30">
      <Icon className="h-6 w-6" aria-hidden="true" />
    </span>
    <h1 className="text-2xl font-medium text-foreground sm:text-3xl">{title}</h1>
    <p className="mt-3 max-w-md text-sm leading-relaxed text-muted-foreground">{children}</p>
    <Button asChild variant="lime" className="mt-8 rounded-[9px]">
      <Link to={backTo}><ArrowLeft /> {backLabel}</Link>
    </Button>
  </motion.section>
);

export default NotFoundState;
