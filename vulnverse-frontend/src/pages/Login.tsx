import { useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { LockKeyhole, Mail } from "lucide-react";
import AuthLayout from "@/components/auth/AuthLayout";
import { AuthField, FormAlert, PasswordField } from "@/components/auth/AuthFields";
import { loginSchema, toFieldErrors, type FieldErrors } from "@/components/auth/authSchemas";
import { useSession } from "@/auth/sessionContext";
import { loginErrorMessage } from "@/auth/authErrors";
import { appRoutes } from "@/components/app/navigation";

type LoginField = "email" | "password";
type LoginState = { from?: string; registered?: string; expired?: boolean } | null;

/** Sign-in form connected to the connecter mutation; the session itself lives in an HttpOnly cookie. */
const Login = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as LoginState;
  const { status, login } = useSession();
  const [values, setValues] = useState({ email: state?.registered ?? "", password: "" });
  const [errors, setErrors] = useState<FieldErrors<LoginField>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Only private-area paths are valid return targets; otherwise the overview (Vue d’ensemble) opens first.
  const target = state?.from?.startsWith("/") && !state.from.startsWith("//") ? state.from : appRoutes.dashboard;

  if (status === "authenticated" && !submitting) return <Navigate to={target} replace />;

  const update = (field: LoginField, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    setServerError(null);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (submitting) return;
    const parsed = loginSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(toFieldErrors<LoginField>(parsed.error));
      return;
    }
    setErrors({});
    setServerError(null);
    setSubmitting(true);
    try {
      await login(parsed.data.email, parsed.data.password);
      navigate(target, { replace: true });
    } catch (error) {
      setServerError(loginErrorMessage(error));
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      heading="Connexion"
      welcome="Bienvenue sur VulnVerse"
      intro="Analysez vos dépendances Maven et gardez le contrôle sur les vulnérabilités connues de vos projets."
      switchLink={<Link to="/signup" className="vv-focus rounded underline-offset-4 hover:underline">Créer un compte</Link>}
    >
      {state?.registered && !serverError && <FormAlert tone="success" className="mt-0 mb-5">Compte créé. Connectez-vous avec votre adresse e-mail et votre mot de passe.</FormAlert>}
      {state?.expired && !serverError && <FormAlert tone="error" className="mt-0 mb-5">Votre session a expiré. Reconnectez-vous pour continuer.</FormAlert>}
      <form noValidate onSubmit={handleSubmit} className="space-y-4" aria-busy={submitting}>
        <AuthField
          id="email"
          label="Adresse e-mail"
          icon={Mail}
          type="email"
          autoComplete="email"
          value={values.email}
          error={errors.email}
          disabled={submitting}
          onChange={(event) => update("email", event.target.value)}
        />
        <PasswordField
          id="password"
          label="Mot de passe"
          icon={LockKeyhole}
          autoComplete="current-password"
          value={values.password}
          error={errors.password}
          disabled={submitting}
          onChange={(event) => update("password", event.target.value)}
        />
        <div className="flex justify-center pt-3">
          <button type="submit" className="vv-submit" disabled={submitting}>
            {submitting ? "Connexion…" : "Se connecter"}
          </button>
        </div>
      </form>
      {serverError && <FormAlert tone="error">{serverError}</FormAlert>}
    </AuthLayout>
  );
};

export default Login;
