import { useRef, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { FileCode2, FolderPlus, History, Layers, RefreshCcw, ScanSearch, ShieldCheck, Wand2, type LucideIcon } from "lucide-react";
import "@fontsource-variable/inter-tight";
import "@fontsource-variable/urbanist";
import "@/styles/automark.css";
import { AutomarkAccordion, AutomarkBadge, AutomarkFooter, AutomarkHeader, SporeCanvas } from "@/components/automark/AutomarkParts";
import { useAutomarkMotion } from "@/components/automark/useAutomarkMotion";
import ShowcaseVideo from "@/components/automark/ShowcaseVideo";

/**
 * Public landing page, built on the Automark template (Themefisher, MIT; templates/landing template, index.astro):
 * hero with particles, light beams and purple glow, tilted product showcase, features grid, steps, history,
 * FAQ, call to action and footer. Everything is scoped under `.automark`; the private area keeps Smart Home.
 * The showcase pictures are real VulnVerse screens taken with sample data (no personal data).
 */
const Index = () => {
  const root = useRef<HTMLDivElement>(null);
  useAutomarkMotion(root);

  return (
    <div ref={root} className="automark relative min-h-dvh overflow-x-clip">
      <AutomarkHeader />
      <main id="main-content" tabIndex={-1} className="focus:outline-none">
        <Hero />
        <hr className="am-rule" />
        <Features />
        <Steps />
        <HistorySection />
        <Faq />
        <CallToAction />
      </main>
      <AutomarkFooter />
    </div>
  );
};

/* ---------------------------------------------------------------- Hero + showcase (index.astro "Banner") */

const Hero = () => (
  <section aria-labelledby="hero-title" className="relative isolate overflow-hidden pb-[7.5rem] pt-[8.5rem] lg:pb-[9.25rem] lg:pt-40 xl:pt-[12.5rem]">
    <div className="am-container relative">
      <div aria-hidden="true" className="absolute left-0 top-0 w-full">
        <div className="h-[25rem] w-full -translate-y-10 overflow-hidden">
          <SporeCanvas />
        </div>
      </div>
      <div className="relative z-10 mb-16 flex flex-col items-center text-center lg:mb-20">
        <div data-am-hero-item className="am-hero-badge mb-6">
          <span className="am-rect">
            <span className="am-dot one" />
            <span className="am-dot two" />
            <span className="am-dot three" />
            <span className="am-dot four" />
          </span>
          <span className="am-badge-content">Analyse des dépendances Maven</span>
        </div>
        <h1 id="hero-title" data-am-hero-item className="am-h1 am-highlight mx-auto mb-8 max-w-[56rem] text-balance">
          Vos dépendances. Votre sécurité. <strong>Votre contrôle.</strong>
        </h1>
        <p data-am-hero-item className="mx-auto mb-10 max-w-[38rem] text-base md:text-lg">
          Analysez les dépendances de vos projets Java, identifiez les vulnérabilités connues et explorez des versions alternatives avec SmartFix.
        </p>
        <div data-am-hero-item className="flex flex-wrap items-center justify-center gap-4">
          <Link to="/signup" className="am-btn am-btn-primary">Commencer</Link>
          <a href="#fonctionnement" className="am-btn am-btn-outline">Découvrir VulnVerse</a>
        </div>
      </div>
      <ShowcaseVideo />
    </div>
    <div
      aria-hidden="true"
      className="absolute left-1/2 top-0 -z-20 size-[40rem] -translate-x-1/2 -translate-y-1/2 blur-2xl xl:size-[75rem]"
      style={{ background: "radial-gradient(circle, #937AFF 0%, color-mix(in srgb, #937AFF 78%, transparent) 20%, transparent 70%)" }}
    />
    <LightBeams />
  </section>
);

/** The three blurred light beams and violet halo at the top left of the template's banner. */
const LightBeams = () => (
  <div aria-hidden="true" className="pointer-events-none absolute left-0 top-0 -z-10">
    <svg width="567" height="558" fill="none" className="max-sm:w-80 max-sm:h-auto" viewBox="0 0 567 558">
      <g opacity=".5">
        <g filter="url(#am-beam-a)" style={{ mixBlendMode: "plus-lighter" }}>
          <path fill="url(#am-beam-b)" d="M-20.527-7.51 10.182-43l259.774 233.148-13.283 15.352-277.2-213.01Z" />
        </g>
        <g filter="url(#am-beam-c)" style={{ mixBlendMode: "plus-lighter" }}>
          <path fill="url(#am-beam-d)" d="M-52 13.659-20.788-25l267.328 224.459-13.502 16.722-285.04-202.522Z" />
        </g>
        <g filter="url(#am-beam-e)" style={{ mixBlendMode: "plus-lighter" }}>
          <path fill="url(#am-beam-f)" d="M-108.079-4.9-66.125-46l290.011 307.352-18.147 17.779-313.818-284.03Z" />
        </g>
        <g filter="url(#am-beam-g)">
          <ellipse cx="143" cy="252.378" fill="#4D36D0" fillOpacity=".5" rx="143" ry="252.378" transform="scale(-1 1) rotate(46.133 191.203 -117.756)" />
        </g>
      </g>
      <defs>
        {[
          ["am-beam-a", "-44.527", "-67", "338.484", "296.5", 12],
          ["am-beam-c", "-76.001", "-49", "346.541", "289.181", 12],
          ["am-beam-e", "-132.079", "-70", "379.965", "373.131", 12],
          ["am-beam-g", "-348.178", "-349.061", "914.454", "906.103", 125],
        ].map(([id, x, y, width, height, blur]) => (
          <filter key={id} id={String(id)} x={x} y={y} width={width} height={height} colorInterpolationFilters="sRGB" filterUnits="userSpaceOnUse">
            <feFlood floodOpacity="0" result="BackgroundImageFix" />
            <feBlend in="SourceGraphic" in2="BackgroundImageFix" result="shape" />
            <feGaussianBlur result="effect1" stdDeviation={blur} />
          </filter>
        ))}
        {[
          ["am-beam-b", -5.173, 258.744, -25.255, 203.106],
          ["am-beam-d", -36.394, 235.144, -5.671, 213.574],
          ["am-beam-f", -87.102, 208.568, -25.45, 276.359],
        ].map(([id, x1, x2, y1, y2]) => (
          <linearGradient key={id} id={String(id)} x1={x1} x2={x2} y1={y1} y2={y2} gradientUnits="userSpaceOnUse">
            <stop stopColor="#937AFF" />
            <stop offset="1" stopColor="#937AFF" stopOpacity="0" />
          </linearGradient>
        ))}
      </defs>
    </svg>
  </div>
);

/* ---------------------------------------------------------------- Shared bits */

const SectionIntro = ({ title, children, id }: { title: ReactNode; children?: ReactNode; id: string }) => (
  <div data-am-reveal className="am-intro">
    <h2 id={id} className="am-title am-highlight mx-auto mb-2 max-w-[52rem] text-balance">{title}</h2>
    {children && <p className="am-subtitle mx-auto">{children}</p>}
  </div>
);

/** Gradient icon tile standing in for the template's illustration images. */
const IconTile = ({ icon: Icon, size = "md" }: { icon: LucideIcon; size?: "md" | "lg" }) => (
  <span
    aria-hidden="true"
    className={size === "lg" ? "grid size-24 place-items-center rounded-full ring-1 ring-white/10 lg:size-28" : "grid size-14 place-items-center rounded-2xl ring-1 ring-white/10"}
    style={{ background: "linear-gradient(0deg, #4D36D0 0%, #937AFF 100%)", boxShadow: "0 0 40px -8px #4D36D0" }}
  >
    <Icon className={size === "lg" ? "size-10 text-white lg:size-12" : "size-6 text-white"} strokeWidth={1.6} />
  </span>
);

const Sparkle = ({ className }: { className: string }) => (
  <svg aria-hidden="true" className={`absolute z-10 ${className}`} width="23" height="23" viewBox="0 0 23 23" fill="none">
    <path opacity=".5" fill="#E5E5E5" d="M11.5 0s-.122 6.45 2.464 9.036C16.55 11.622 23 11.5 23 11.5s-6.45-.122-9.036 2.464C11.378 16.55 11.5 23 11.5 23s.122-6.45-2.464-9.036C6.45 11.378 0 11.5 0 11.5s6.45.122 9.036-2.464C11.622 6.45 11.5 0 11.5 0Z" />
  </svg>
);

/* ---------------------------------------------------------------- Features (partials/Features.astro) */

const features: { icon: LucideIcon; title: string; text: string; starred?: boolean }[] = [
  {
    icon: FileCode2,
    title: "Import du pom.xml",
    text: "Importez votre fichier pom.xml : VulnVerse lit les dépendances déclarées et résout leurs versions, y compris celles définies par des propriétés Maven.",
  },
  {
    icon: ScanSearch,
    title: "Analyse OSV.dev",
    text: "Chaque version est confrontée aux avis publiés sur OSV.dev (GHSA, CVE), avec leur gravité, leur résumé et leurs références officielles.",
    starred: true,
  },
  {
    icon: Wand2,
    title: "SmartFix",
    text: "SmartFix cherche des versions candidates sur Maven Central et compare leurs avis connus. La version enregistrée dans VulnVerse ne change qu’après votre confirmation.",
  },
];

const Features = () => (
  <section aria-labelledby="fonctionnalites" className="am-section-box relative isolate mx-3 overflow-hidden sm:mx-5">
    <div className="am-container flex flex-col gap-10 lg:gap-16">
      <SectionIntro id="fonctionnalites" title={<>Trois outils pour <strong>sécuriser vos dépendances</strong></>}>
        Importez vos dépendances, repérez les avis connus et comparez des versions alternatives, sans quitter VulnVerse.
      </SectionIntro>
      <div className="grid border-b border-r border-white/5 md:grid-cols-3">
        {features.map((feature) => (
          <article key={feature.title} data-am-reveal className="relative border-l border-t border-white/5 p-8 text-center xl:px-10 xl:py-11">
            <div className="mb-6 flex justify-center"><IconTile icon={feature.icon} /></div>
            <h3 className="am-h5 mb-4">{feature.title}</h3>
            <p>{feature.text}</p>
            {feature.starred && (
              <>
                <Sparkle className="left-0 top-0 -translate-x-1/2 -translate-y-1/2" />
                <Sparkle className="right-0 top-0 -translate-y-1/2 translate-x-1/2" />
                <Sparkle className="bottom-0 left-0 -translate-x-1/2 translate-y-1/2" />
                <Sparkle className="bottom-0 right-0 translate-x-1/2 translate-y-1/2" />
              </>
            )}
          </article>
        ))}
      </div>
    </div>
    <div aria-hidden="true" className="pointer-events-none absolute bottom-0 left-0 -z-10">
      <svg width="1880" height="706" viewBox="0 0 1880 706" fill="none">
        <g filter="url(#am-feat-blur)">
          <path fill="url(#am-feat-grad)" d="M265 598.973C173.931 658.402-22.581 807.13-125 857.275V910h1875c-58.06 0-607.24-266.809-763.544-379.826C472.864 158.816 488.018 453.438 265 598.973Z" />
        </g>
        <defs>
          <filter id="am-feat-blur" x="-475" y="0" width="2575" height="1260" filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
            <feFlood floodOpacity="0" result="BackgroundImageFix" />
            <feBlend in="SourceGraphic" in2="BackgroundImageFix" result="shape" />
            <feGaussianBlur stdDeviation="175" result="effect1" />
          </filter>
          <linearGradient id="am-feat-grad" x1="641.165" y1="334" x2="641.165" y2="910" gradientUnits="userSpaceOnUse">
            <stop stopColor="#4D36D0" />
            <stop offset="1" stopColor="#937AFF" />
          </linearGradient>
        </defs>
      </svg>
    </div>
  </section>
);

/* ---------------------------------------------------------------- How it works (BusinessNeeds + StepCard) */

const steps: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: FolderPlus, title: "Projet", text: "Créez un projet pour regrouper les dépendances d’une application Java." },
  { icon: FileCode2, title: "POM", text: "Importez votre pom.xml ou ajoutez les dépendances une à une : groupId, artifactId et version." },
  { icon: ScanSearch, title: "Analyse", text: "Lancez l’analyse : chaque version est comparée aux avis connus d’OSV.dev, puis le résultat est enregistré." },
  { icon: Wand2, title: "Corrections", text: "Comparez des versions candidates avec SmartFix, puis reportez celle que vous retenez dans votre pom.xml." },
];

const Steps = () => (
  <section aria-labelledby="fonctionnement" className="am-section relative isolate">
    <div className="am-container flex flex-col gap-10 lg:gap-16">
      <SectionIntro id="fonctionnement" title={<>Du pom.xml aux corrections, <strong>en quatre étapes</strong></>} />
      <ol className="flex flex-col gap-y-2 px-0 sm:px-4">
        {steps.map((step, index) => (
          <li key={step.title} data-am-reveal className="relative p-8 xl:px-40 xl:py-2" style={{ marginInline: `clamp(0px, calc((100vw - 1280px) * 999), ${index * 38}px)` }}>
            <div className="flex flex-col items-center gap-y-6 lg:flex-row lg:justify-between lg:gap-y-0">
              <div className="max-lg:order-1"><IconTile icon={step.icon} size="lg" /></div>
              <div className="relative grid place-items-center max-lg:order-0">
                <span aria-hidden="true" className="am-t-stroke font-am-display text-[5rem] font-extrabold leading-none lg:text-[100px]">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <h3 className="am-h5 absolute">
                  <span className="sr-only">Étape {index + 1} : </span>
                  {step.title}
                </h3>
              </div>
              <p className="max-w-xs text-center text-sm max-lg:order-3 lg:w-1/3 lg:max-w-none lg:text-left">{step.text}</p>
            </div>
            <div aria-hidden="true" className="absolute inset-0 -z-10 size-full">
              <div className="size-full rounded-[2rem] border border-am-border bg-am-primary/5" style={{ transform: "perspective(100px) rotateX(-2deg)" }} />
            </div>
          </li>
        ))}
      </ol>
    </div>
    <div aria-hidden="true" className="absolute inset-0 -z-10 grid size-full place-items-center">
      <div className="size-[56rem] max-w-full rounded-full" style={{ background: "radial-gradient(circle, rgb(147 122 255 / 0.3) 0%, transparent 70%)" }} />
    </div>
  </section>
);

/* ---------------------------------------------------------------- History (growth process + ProcessCard) */

const historyItems: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: History, title: "Analyses enregistrées", text: "Chaque analyse est conservée avec sa date et son résultat : vous les retrouvez à chaque connexion." },
  { icon: RefreshCcw, title: "À jour ou obsolète", text: "Quand les dépendances d’un projet changent, l’analyse précédente reste consultable, clairement marquée comme obsolète." },
  { icon: Layers, title: "Une vue d’ensemble fiable", text: "Le tableau de bord ne compte que les analyses à jour de chaque projet, sans additionner l’historique." },
];

const HistorySection = () => (
  <section aria-labelledby="historique" className="am-section-box relative isolate overflow-hidden !bg-transparent pb-16 xl:pb-[4.75rem]">
    <div className="am-container flex flex-col gap-10 lg:gap-16">
      <SectionIntro id="historique" title={<>Un historique <strong>clair</strong> de chaque analyse</>}>
        Suivez l’évolution de vos projets sans confondre les anciens résultats avec l’état actuel de vos dépendances.
      </SectionIntro>
      <div className="grid gap-8 lg:grid-cols-3 xl:gap-16">
        {historyItems.map((item) => (
          <article key={item.title} data-am-reveal className="flex flex-col items-center rounded-2xl border border-am-border bg-am-body/60 p-8 text-center backdrop-blur-sm xl:px-10 xl:py-11">
            <div className="mb-6"><IconTile icon={item.icon} /></div>
            <h3 className="am-h5">{item.title}</h3>
            <div aria-hidden="true" className="my-4 h-11 w-px bg-am-text-dark/30" />
            <p>{item.text}</p>
          </article>
        ))}
      </div>
      <figure data-am-reveal className="mx-auto w-full max-w-4xl">
        <div className="overflow-hidden rounded-[1.25rem] ring-1 ring-white/10 sm:rounded-[2rem]">
          <img src="/landing/vulnverse-analysis.webp" width={2880} height={1620} loading="lazy" alt="Page d’analyse d’un projet : date de l’analyse, configuration actuelle, historique et résultats par dépendance." className="block aspect-video w-full object-cover" />
        </div>
        <figcaption className="mt-4 text-center text-sm text-am-text-dark">Analyse d’un projet et accès à son historique, avec des données d’exemple.</figcaption>
      </figure>
    </div>
    <div aria-hidden="true" className="absolute inset-x-0 top-0 -z-10 max-md:hidden">
      <svg className="w-full" viewBox="0 0 1920 1099" fill="none" preserveAspectRatio="xMidYMin slice">
        <path
          d="M960 1.5c264.88 0 504.62 61.443 678.08 160.705 173.5 99.286 280.42 236.22 280.42 387.151 0 150.931-106.92 287.866-280.42 387.152-173.46 99.262-413.2 160.702-678.08 160.702-264.884 0-504.617-61.44-678.077-160.702C108.42 837.222 1.5 700.287 1.5 549.356S108.42 261.491 281.923 162.205C455.383 62.943 695.116 1.5 960 1.5Z"
          fill="#000"
          stroke="url(#am-proc-stroke)"
          strokeWidth="3"
        />
        <defs>
          <linearGradient id="am-proc-stroke" x1="960" y1="0" x2="960" y2="84.352" gradientUnits="userSpaceOnUse">
            <stop stopColor="#4D36D0" />
            <stop offset="1" stopColor="#03010E" />
          </linearGradient>
        </defs>
      </svg>
    </div>
    <div aria-hidden="true" className="absolute inset-0 -z-10 grid size-full place-items-center">
      <div className="size-[56rem] max-w-full rounded-full" style={{ background: "radial-gradient(circle, rgb(77 54 208 / 0.3) 0%, transparent 70%)" }} />
    </div>
  </section>
);

/* ---------------------------------------------------------------- FAQ (components/Faq.astro) */

const questions: { question: string; answer: string }[] = [
  {
    question: "Quels projets VulnVerse prend-il en charge ?",
    answer: "Les projets Java gérés avec Maven : VulnVerse travaille sur les dépendances déclarées dans le pom.xml, identifiées par leur groupId, leur artifactId et leur version.",
  },
  {
    question: "D’où viennent les vulnérabilités affichées ?",
    answer: "De la base publique OSV.dev, qui regroupe notamment les avis GitHub (GHSA) et les CVE. VulnVerse affiche les avis connus pour la version exacte de chaque dépendance.",
  },
  {
    question: "SmartFix modifie-t-il mon fichier pom.xml ?",
    answer: "Non. SmartFix propose des versions candidates trouvées sur Maven Central et compare leurs avis. Si vous confirmez un choix, seule la version enregistrée dans VulnVerse change ; vous mettez ensuite votre pom.xml à jour vous-même.",
  },
  {
    question: "Une dépendance sans avis est-elle forcément sûre ?",
    answer: "Non. L’absence d’avis connu n’est pas une preuve d’absence de faille : VulnVerse indique ce qui est publié aujourd’hui, sans garantir la sécurité totale de vos dépendances.",
  },
  {
    question: "Mes analyses sont-elles conservées ?",
    answer: "Oui. Chaque analyse est enregistrée sur votre compte avec sa date. Lorsque vos dépendances changent, l’ancienne analyse reste consultable mais elle est signalée comme obsolète.",
  },
];

const Faq = () => (
  <section aria-labelledby="faq" className="am-section">
    <div className="am-container grid gap-10 lg:grid-cols-2 lg:gap-16">
      <div className="max-lg:text-center">
        <div data-am-reveal className="lg:sticky lg:top-28">
          <h2 id="faq" className="am-title mb-2 text-balance">Questions fréquentes</h2>
          <p className="am-subtitle max-lg:mx-auto">Ce que VulnVerse fait, et ce qu’il ne fait pas.</p>
          <Link to="/login" className="am-btn am-btn-outline mt-9">Se connecter</Link>
        </div>
      </div>
      <div data-am-reveal className="space-y-4">
        {questions.map((item) => (
          <AutomarkAccordion key={item.question} question={item.question}>{item.answer}</AutomarkAccordion>
        ))}
      </div>
    </div>
  </section>
);

/* ---------------------------------------------------------------- Call to action (components/CallToAction.astro) */

const CallToAction = () => (
  <section aria-labelledby="cta-title" className="am-section">
    <div className="am-container">
      <div data-am-reveal className="relative isolate overflow-hidden rounded-[2rem] bg-am-light px-6 py-20">
        <div className="am-intro relative">
          <AutomarkBadge>Projets Java · Maven</AutomarkBadge>
          <h2 id="cta-title" className="am-title am-highlight mx-auto max-w-[44rem] text-balance">
            Gardez une longueur d’avance sur <strong>les vulnérabilités connues</strong>
          </h2>
          <p className="am-subtitle mx-auto max-w-[36rem] text-lg">Créez votre compte et lancez la première analyse de vos dépendances.</p>
          <Link to="/signup" className="am-btn am-btn-primary mt-6">
            <ShieldCheck className="size-4" aria-hidden="true" /> Créer un compte
          </Link>
        </div>
        <div
          aria-hidden="true"
          className="absolute bottom-0 right-0 -z-10 size-[30rem] translate-x-[40%] translate-y-1/2 blur-2xl xl:size-[70rem]"
          style={{ background: "radial-gradient(circle, color-mix(in srgb, #937AFF 60%, white) 0%, #937AFF 10%, transparent 60%)" }}
        />
        <div aria-hidden="true" className="absolute top-1/2 -z-10 h-1/2 w-full -translate-y-1/2 overflow-hidden">
          <SporeCanvas />
        </div>
      </div>
    </div>
  </section>
);

export default Index;
