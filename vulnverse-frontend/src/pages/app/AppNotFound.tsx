import { useLocation } from "react-router-dom";
import { MapPinOff } from "lucide-react";
import NotFoundState from "@/components/app/NotFoundState";
import { appRoutes } from "@/components/app/navigation";

/** Unknown address inside the private area (e.g. a mistyped project sub-page). */
const AppNotFound = () => {
  const { pathname } = useLocation();
  return (
    <NotFoundState title="Page introuvable" icon={MapPinOff} backTo={appRoutes.dashboard} backLabel="Retour à la vue d’ensemble">
      L’adresse <span className="break-all font-mono text-foreground">{pathname}</span> ne correspond à aucune page de VulnVerse.
    </NotFoundState>
  );
};

export default AppNotFound;
