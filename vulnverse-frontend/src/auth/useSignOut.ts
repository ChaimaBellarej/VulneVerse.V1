import { useCallback, useState } from "react";
import { useNavigate } from "react-router-dom";
import { notifyWarning } from "@/components/projects/notify";
import { useSession } from "./sessionContext";

/** Calls deconnecter, clears the account state and returns to /login (shared by the sidebar and the profile page). */
export const useSignOut = () => {
  const navigate = useNavigate();
  const { logout } = useSession();
  const [signingOut, setSigningOut] = useState(false);

  const signOut = useCallback(async () => {
    setSigningOut(true);
    const confirmed = await logout();
    if (!confirmed) {
      notifyWarning("Déconnexion non confirmée", "Le serveur n’a pas confirmé la fin de la session. Les informations du compte ont été effacées de cet onglet.");
    }
    navigate("/login", { replace: true });
  }, [logout, navigate]);

  return { signOut, signingOut };
};
