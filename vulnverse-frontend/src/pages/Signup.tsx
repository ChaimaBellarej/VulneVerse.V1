import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { LockKeyhole, Mail, ShieldCheck, UserRound } from "lucide-react";
import AuthLayout from "@/components/auth/AuthLayout";
import { AuthField, FormAlert, PasswordField, PasswordRules } from "@/components/auth/AuthFields";
import { passwordRules, signupSchema, toFieldErrors, type FieldErrors } from "@/components/auth/authSchemas";
import { useSession } from "@/auth/sessionContext";
import { signupError } from "@/auth/authErrors";

type SignupField = "name" | "email" | "password" | "confirm";

/** Sign-up form connected to the inscrire mutation; on success the user signs in on /login. */
const Signup = () => {
  const [values, setValues] = useState({ name: "", email: "", password: "", confirm: "" });
  const [errors, setErrors] = useState<FieldErrors<SignupField>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();
  const { register } = useSession();

  const update = (field: SignupField, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    setServerError(null);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (submitting) return;
    const parsed = signupSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(toFieldErrors<SignupField>(parsed.error));
      return;
    }
    setErrors({});
    setServerError(null);
    setSubmitting(true);
    try {
      const account = await register(parsed.data.name, parsed.data.email, parsed.data.password);
      navigate("/login", { replace: true, state: { registered: account.email } });
    } catch (error) {
      const { field, message } = signupError(error);
      setSubmitting(false);
      if (field) {
        setErrors({ [field]: message });
        // The inputs are re-enabled on the next render: focus the field afterwards.
        window.setTimeout(() => document.getElementById(field)?.focus(), 0);
      } else {
        setServerError(message);
      }
    }
  };

  const rules = passwordRules.map((rule) => ({ label: rule.label, met: rule.test(values.password) }));

  return (
    <AuthLayout
      heading="Inscription"
      longForm
      welcome="Rejoignez VulnVerse"
      intro="Créez votre espace pour analyser vos projets Java et retrouver vos résultats de sécurité."
      switchLink={<>Déjà un compte ? <Link to="/login" className="vv-focus rounded font-semibold underline-offset-4 hover:underline">Se connecter</Link></>}
    >
      <form noValidate onSubmit={handleSubmit} className="space-y-3" aria-busy={submitting}>
        {/* Two columns from 640 px: the wider card keeps the whole form on one screen. */}
        <div className="grid gap-3 sm:grid-cols-2 sm:items-start sm:gap-4">
          <AuthField
            id="name"
            label="Nom complet"
            icon={UserRound}
            autoComplete="name"
            value={values.name}
            error={errors.name}
            disabled={submitting}
            onChange={(event) => update("name", event.target.value)}
          />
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
            autoComplete="new-password"
            value={values.password}
            error={errors.password}
            disabled={submitting}
            onChange={(event) => update("password", event.target.value)}
          />
          <PasswordField
            id="confirm"
            label="Confirmer le mot de passe"
            icon={ShieldCheck}
            autoComplete="new-password"
            value={values.confirm}
            error={errors.confirm}
            disabled={submitting}
            onChange={(event) => update("confirm", event.target.value)}
          />
          <PasswordRules rules={rules} className="mt-0 sm:col-span-2 sm:flex sm:flex-wrap sm:justify-between sm:gap-x-4" />
        </div>
        <div className="flex justify-center pt-2 sm:pt-3">
          <button type="submit" className="vv-submit" disabled={submitting}>
            {submitting ? "Création du compte…" : "Créer mon compte"}
          </button>
        </div>
      </form>
      {serverError && <FormAlert tone="error">{serverError}</FormAlert>}
    </AuthLayout>
  );
};

export default Signup;
