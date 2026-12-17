import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { AlertTriangle, ArrowLeft, CircleDashed, GitBranch, RotateCw, ScanLine, ServerCrash, ShieldAlert, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { appRoutes } from "@/components/app/navigation";
import { reveal } from "@/components/app/motion";
import DependencyFormFields, { CoordinatesPreview } from "@/components/dependencies/DependencyFormFields";
import { LiveResultBadge, ScanningState } from "@/components/analysis/AnalysisParts";
import { SeverityDistribution } from "@/components/analysis/SeverityBadge";
import VulnerabilityList from "@/components/analysis/VulnerabilityList";
import { formatAnalysisTime, outcomeOf, useAnalyseDependency, useStoredDependencyAnalysis, useVulnerabilities } from "@/hooks/useAnalyses";
import { GraphQLRequestError } from "@/lib/graphql/client";
import { formatCoordinates, trimCoordinates, validateDependencyInput, type DependencyFieldErrors } from "@/lib/mavenCoordinates";
import { cn } from "@/lib/utils";
import type { DependencyInput } from "@/types/vulnverse";

const fieldOrder = ["groupId", "artifactId", "version"] as const;
const emptyInput: DependencyInput = { groupId: "", artifactId: "", version: "" };

/** Header of a result: icon, title, analysed coordinates and the "temporary real result" marker. */
const ResultHeader = ({ icon: Icon, tone, title, input, time, headingRef }: { icon: typeof ShieldAlert; tone: string; title: string; input: DependencyInput; time?: string; headingRef: React.Ref<HTMLHeadingElement> }) => (
  <div className="flex flex-wrap items-start gap-4">
    <span className={cn("flex h-11 w-11 flex-none items-center justify-center rounded-2xl ring-1", tone)}>
      <Icon className="h-5 w-5" aria-hidden="true" />
    </span>
    <div className="min-w-0 flex-1">
      <h2 ref={headingRef} tabIndex={-1} className="text-lg font-medium text-foreground focus:outline-none">{title}</h2>
      <p className="mt-1 break-all font-mono text-[13px] text-muted-foreground">{formatCoordinates(input)}</p>
    </div>
    {time && <LiveResultBadge time={time} />}
  </div>
);

/**
 * analyserDependance: real analysis of one Maven coordinate through the backend (OSV.dev), on demand only.
 * The result is kept for this session in memory; nothing is saved and no dependency is modified.
 */
const DependencyAnalysis = () => {
  const [searchParams] = useSearchParams();
  const prefill = { groupId: searchParams.get("groupId") ?? "", artifactId: searchParams.get("artifactId") ?? "", version: searchParams.get("version") ?? "" };
  // A saved dependency the analysis was opened from, for the way back (its data is never changed here).
  const origin = searchParams.get("projectId") && searchParams.get("dependencyId") ? { projectId: searchParams.get("projectId")!, dependencyId: searchParams.get("dependencyId")! } : null;

  const [values, setValues] = useState<DependencyInput>(prefill);
  const [errors, setErrors] = useState<DependencyFieldErrors>({});
  // Coordinates whose result is shown: the prefilled ones only display a result already obtained in this session.
  const [submitted, setSubmitted] = useState<DependencyInput | null>(() => (Object.keys(validateDependencyInput(prefill)).length ? null : trimCoordinates(prefill)));
  const analyse = useAnalyseDependency();
  const stored = useStoredDependencyAnalysis(submitted);
  const vulnerabilities = useVulnerabilities(stored?.result);
  const resultHeading = useRef<HTMLHeadingElement>(null);

  // Move focus to the result once it is shown, for keyboard and screen-reader users.
  useEffect(() => {
    if (analyse.isSuccess || analyse.isError) resultHeading.current?.focus();
  }, [analyse.isSuccess, analyse.isError]);

  const handleChange = (field: keyof DependencyInput, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const launch = (input: DependencyInput) => {
    if (analyse.isPending) return;
    const trimmed = trimCoordinates(input);
    setSubmitted(trimmed);
    analyse.mutate(trimmed);
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (analyse.isPending) return;
    const found = validateDependencyInput(values);
    const firstInvalid = fieldOrder.find((field) => found[field]);
    if (firstInvalid) {
      // Invalid coordinates: nothing is sent to the backend.
      setErrors(found);
      document.getElementById(`analyse-dependency-${firstInvalid}`)?.focus();
      return;
    }
    launch(values);
  };

  const result = stored?.result;
  const outcome = result ? outcomeOf(result) : null;
  const time = stored ? formatAnalysisTime(stored.analysedAt) : undefined;
  const analysedInput = result ? { groupId: result.dependance.groupId, artifactId: result.dependance.artifactId, version: result.dependance.version } : submitted;
  const networkError = analyse.error instanceof GraphQLRequestError && analyse.error.kind === "network";

  return (
    <div className="space-y-6">
      <motion.div {...reveal(0)}>
        <Button asChild variant="ghost" size="sm" className="-ml-3 rounded-xl text-muted-foreground hover:bg-muted/60 hover:text-foreground">
          {origin ? (
            <Link to={appRoutes.projectDependency(origin.projectId, origin.dependencyId)}><ArrowLeft /> Retour à la dépendance</Link>
          ) : (
            <Link to={appRoutes.analyses}><ArrowLeft /> Retour au centre d’analyse</Link>
          )}
        </Button>
      </motion.div>
      <motion.header {...reveal(1)} className="max-w-2xl">
        <h1 className="text-[24px] font-semibold leading-tight tracking-[-0.01em] text-foreground sm:text-[26px]">Analyse indépendante</h1>
        <p className="mt-1 text-[13.5px] text-foreground/80 sm:text-[14px]">Vulnérabilités connues d’une version Maven précise, hors projet. Le résultat reste disponible pendant votre session.</p>
      </motion.header>

      <div>
        <motion.section {...reveal(2)} aria-labelledby="analyse-form-title" className="rounded-[22px] border border-border/60 bg-card p-4 sm:px-5">
          <h2 id="analyse-form-title" className="sr-only">Coordonnées Maven</h2>
          <form noValidate onSubmit={handleSubmit} aria-busy={analyse.isPending}>
            <fieldset disabled={analyse.isPending} className="[&>div]:grid [&>div]:gap-4 [&>div]:space-y-0 md:[&>div]:grid-cols-3">
              <DependencyFormFields idPrefix="analyse-dependency" values={values} errors={errors} onChange={handleChange} autoFocus={!searchParams.get("groupId")} />
            </fieldset>
            <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end">
              <div className="sm:mr-auto"><CoordinatesPreview values={values} /></div>
              <Button
                type="button"
                variant="outline"
                disabled={analyse.isPending}
                className="h-10 rounded-[9px] border-transparent vv-control vv-control-hover hover:text-foreground"
                onClick={() => {
                  setValues(emptyInput);
                  setErrors({});
                  setSubmitted(null);
                  analyse.reset();
                }}
              >
                Effacer
              </Button>
              <Button type="submit" variant="lime" className="h-10 rounded-[9px]" disabled={analyse.isPending}>
                <ScanLine /> {analyse.isPending ? "Analyse en cours…" : "Analyser la dépendance"}
              </Button>
            </div>
          </form>
        </motion.section>

      </div>

      <section aria-label="Résultat de l’analyse">
        {analyse.isPending ? (
          <ScanningState title="Analyse de la dépendance en cours" simulated={false}>
            Le serveur VulnVerse interroge OSV.dev pour {submitted ? formatCoordinates(submitted) : "ces coordonnées"}. La réponse peut prendre quelques secondes.
          </ScanningState>
        ) : analyse.isError ? (
          <div className="app-panel border-warning/40 p-5 sm:p-7">
            <ResultHeader
              icon={networkError ? ServerCrash : AlertTriangle}
              tone="bg-warning/10 text-warning ring-warning/30"
              title={networkError ? "Serveur VulnVerse injoignable" : "Analyse impossible"}
              input={submitted ?? emptyInput}
              headingRef={resultHeading}
            />
            <p className="mt-5 rounded-xl border border-warning/30 bg-warning/5 px-4 py-3 text-sm text-warning">{analyse.error instanceof Error ? analyse.error.message : "Une erreur inattendue est survenue."}</p>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">Aucun résultat n’a été obtenu : l’état de sécurité de cette version reste inconnu.</p>
            {submitted && (
              <Button variant="outline" className="mt-5 rounded-[9px] border-transparent vv-control vv-control-hover hover:text-foreground" onClick={() => launch(submitted)}>
                <RotateCw /> Réessayer
              </Button>
            )}
          </div>
        ) : !result || !analysedInput ? (
          <div className="app-panel flex flex-col items-center px-6 py-12 text-center">
            <CircleDashed className="mb-4 h-7 w-7 text-muted-foreground" aria-hidden="true" />
            <p className="text-foreground">Aucune analyse lancée</p>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              Saisissez des coordonnées Maven puis lancez l’analyse : aucune requête n’est envoyée tant que vous ne cliquez pas sur « Analyser la dépendance ».
            </p>
          </div>
        ) : outcome === "notPerformed" ? (
          <div className="app-panel border-warning/40 p-5 sm:p-7">
            <ResultHeader icon={AlertTriangle} tone="bg-warning/10 text-warning ring-warning/30" title="Analyse non effectuée" input={analysedInput} time={time} headingRef={resultHeading} />
            <p className="mt-5 rounded-xl border border-warning/30 bg-warning/5 px-4 py-3 text-sm text-warning">{result.message}</p>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              Le serveur n’a pas pu analyser cette version : le compteur à {result.nombreVulnerabilites} ne prouve pas qu’elle est sûre. Son état de sécurité reste inconnu.
            </p>
            <Button variant="outline" className="mt-5 rounded-[9px] border-transparent vv-control vv-control-hover hover:text-foreground" onClick={() => launch(analysedInput)}>
              <RotateCw /> Relancer l’analyse
            </Button>
          </div>
        ) : outcome === "clean" ? (
          <div className="app-panel p-5 sm:p-7">
            <ResultHeader icon={ShieldCheck} tone="bg-success/10 text-success ring-success/30" title="Aucune vulnérabilité signalée" input={analysedInput} time={time} headingRef={resultHeading} />
            <p className="mt-5 text-sm text-foreground">{result.message}</p>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              Ce résultat ne garantit pas que la dépendance est totalement sécurisée : seuls les avis connus d’OSV.dev au moment de l’analyse sont pris en compte.
            </p>
          </div>
        ) : (
          <div className="app-panel app-panel-accent p-5 sm:p-7">
            <ResultHeader
              icon={ShieldAlert}
              tone="bg-accent/15 text-accent ring-accent/30"
              title={`${result.nombreVulnerabilites} vulnérabilité${result.nombreVulnerabilites > 1 ? "s" : ""} signalée${result.nombreVulnerabilites > 1 ? "s" : ""}`}
              input={analysedInput}
              time={time}
              headingRef={resultHeading}
            />
            <p className="mt-5 text-sm text-foreground">{result.message}</p>
            {vulnerabilities.length > 0 && (
              <div className="mt-5 max-w-md">
                <SeverityDistribution vulnerabilities={vulnerabilities} />
              </div>
            )}
            <h3 className="mb-3 mt-7 text-sm font-medium text-foreground">Avis détectés</h3>
            {vulnerabilities.length > 0 ? (
              <VulnerabilityList vulnerabilities={vulnerabilities} idPrefix="single" />
            ) : (
              <p className="text-sm text-muted-foreground">Le serveur signale des vulnérabilités sans en fournir le détail.</p>
            )}
            <p className="mt-4 text-xs text-muted-foreground">Gravités telles que fournies par la source ; aucun score n’est calculé. Les avis peuvent évoluer : relancez l’analyse pour un résultat à jour.</p>
            <Button asChild variant="lime" className="mt-5 rounded-[9px]">
              <Link to={origin ? appRoutes.smartfixForDependency(origin.projectId, origin.dependencyId) : appRoutes.smartfixFor(analysedInput)}><GitBranch /> Rechercher des corrections</Link>
            </Button>
          </div>
        )}
      </section>
    </div>
  );
};

export default DependencyAnalysis;
