import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Menu, X } from "lucide-react";
import { VulnVerseWordmark } from "@/components/VulnVerseLogo";
import { cn } from "@/lib/utils";

/**
 * Building blocks of the Automark template (Themefisher, MIT) rewritten in React for the public landing page:
 * Header.astro, Footer.astro, Badge.astro, Accordion.astro and public/scripts/particleCanvas.js.
 * They only use the scoped `.automark` styles (src/styles/automark.css) and the am-* Tailwind colours.
 */

const landingLinks = [
  { label: "Fonctionnalités", href: "#fonctionnalites" },
  { label: "Fonctionnement", href: "#fonctionnement" },
  { label: "Historique", href: "#historique" },
  { label: "FAQ", href: "#faq" },
];

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** VulnVerse logo in the Automark header and footer. */
export const AutomarkLogo = ({ className }: { className?: string }) => (
  <Link to="/" aria-label="VulnVerse, accueil" className={cn("am-focus inline-flex items-center gap-2.5 rounded-lg", className)}>
    <VulnVerseWordmark className="h-10 w-auto" tone="onDark" />
  </Link>
);

/**
 * Header.astro: logo, rounded blurred menu, primary button; hides while scrolling down past 200 px and comes back
 * when scrolling up (main.js). On phones the menu opens below the bar.
 */
export const AutomarkHeader = () => {
  const [open, setOpen] = useState(false);
  const [hidden, setHidden] = useState(false);
  const menuId = useId();

  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      setHidden(y > 200 && y > last);
      last = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header className="am-header" data-hidden={hidden && !open}>
      <nav aria-label="Navigation principale" className="am-container relative z-30 flex flex-wrap items-center justify-between gap-y-4">
        <AutomarkLogo />
        <ul className="hidden items-center gap-x-2 rounded-full bg-am-dark/30 px-6 backdrop-blur-lg lg:flex xl:gap-x-8">
          {landingLinks.map((link) => (
            <li key={link.href}>
              <a href={link.href} className="am-nav-link">{link.label}</a>
            </li>
          ))}
        </ul>
        <div className="flex items-center gap-2">
          {/* Visibility sits on wrappers: the scoped .am-* display rules would override Tailwind's `hidden`. */}
          <span className="hidden sm:block"><Link to="/login" className="am-nav-link">Se connecter</Link></span>
          <span className="hidden lg:block"><Link to="/signup" className="am-btn am-btn-primary">Commencer</Link></span>
          <button
            type="button"
            aria-expanded={open}
            aria-controls={menuId}
            aria-label={open ? "Fermer le menu" : "Ouvrir le menu"}
            onClick={() => setOpen((value) => !value)}
            className="am-focus grid size-12 place-items-center rounded-xl bg-am-dark/10 text-white backdrop-blur-lg lg:hidden"
          >
            {open ? <X className="size-6" aria-hidden="true" /> : <Menu className="size-6" aria-hidden="true" />}
          </button>
        </div>
        <div id={menuId} hidden={!open} className="w-full rounded-2xl bg-am-light/95 p-6 backdrop-blur-lg lg:hidden">
          <ul className="text-center">
            {landingLinks.map((link) => (
              <li key={link.href}>
                <a href={link.href} onClick={() => setOpen(false)} className="am-nav-link">{link.label}</a>
              </li>
            ))}
            <li className="sm:hidden">
              <Link to="/login" className="am-nav-link">Se connecter</Link>
            </li>
          </ul>
          <div className="mt-4 flex justify-center">
            <Link to="/signup" className="am-btn am-btn-primary">Commencer</Link>
          </div>
        </div>
      </nav>
      {/* Expanded menu background (#nav-menu-bg) */}
      <div aria-hidden="true" className={cn("fixed inset-x-0 top-0 -z-10 bg-am-dark/50 backdrop-blur-sm transition-[height] duration-300 lg:hidden", open ? "h-dvh" : "h-0")} />
    </header>
  );
};

/**
 * particleCanvas.js ("spores"): white particles rising slowly. Paused off screen, fewer on phones, and drawn once
 * without motion when the user prefers reduced motion.
 */
export const SporeCanvas = ({ count = 140, minSize = 0.2, maxSize = 1.6, maxSpeed = 0.1, size = 800, className }: { count?: number; minSize?: number; maxSize?: number; maxSpeed?: number; size?: number; className?: string }) => {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const phone = window.innerWidth < 768;
    const total = phone ? Math.min(count, 40) : count;
    const side = phone ? Math.min(size, 1000) : size;
    canvas.width = side;
    canvas.height = side;
    const particles = Array.from({ length: total }, () => ({
      x: Math.random() * side,
      y: Math.random() * side,
      r: Math.random() * (maxSize - minSize) + minSize,
      vy: Math.random() * maxSpeed - maxSpeed,
    }));
    const draw = () => {
      context.clearRect(0, 0, side, side);
      context.fillStyle = "#FFFFFF";
      for (const particle of particles) {
        context.beginPath();
        context.arc(particle.x, particle.y, particle.r, 0, Math.PI * 2);
        context.fill();
      }
    };
    draw();
    if (reducedMotion()) return;

    let frame = 0;
    let visible = true;
    const tick = () => {
      for (const particle of particles) {
        particle.y += particle.vy;
        if (particle.y < -20) {
          particle.y = side + Math.random() * 20;
          particle.x = Math.random() * side;
        }
      }
      draw();
      frame = requestAnimationFrame(tick);
    };
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !visible) frame = requestAnimationFrame(tick);
      if (!entry.isIntersecting) cancelAnimationFrame(frame);
      visible = entry.isIntersecting;
    });
    observer.observe(canvas);
    frame = requestAnimationFrame(tick);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [count, minSize, maxSize, maxSpeed, size]);

  return <canvas ref={ref} aria-hidden="true" className={cn("w-full", className)} />;
};

/** Badge.astro: white pill with two twinkling stars. */
export const AutomarkBadge = ({ children }: { children: ReactNode }) => (
  <div className="flex max-w-max items-center gap-x-2 rounded-xl bg-white px-4 py-1.5 text-sm font-medium text-am-dark">
    <svg className="am-badge-stars text-am-primary-light" width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
      <path className="star" fill="currentColor" d="M5.833 3.646a.44.44 0 0 0-.41.285l-.3.814c-.41 1.103-.576 1.525-.881 1.83-.305.306-.727.472-1.831.88l-.813.302a.44.44 0 0 0 0 .82l.813.301c1.104.409 1.526.575 1.83.88.306.306.472.727.882 1.831l.3.814a.44.44 0 0 0 .82 0l.302-.814c.408-1.104.574-1.525.88-1.83.305-.306.726-.472 1.83-.88l.814-.302a.44.44 0 0 0 0-.82l-.813-.301c-1.104-.409-1.526-.575-1.831-.88-.306-.306-.472-.728-.88-1.831l-.301-.814a.44.44 0 0 0-.41-.285Z" />
      <path className="star" fill="currentColor" d="M10.5 1.313a.44.44 0 0 0-.41.285l-.13.349c-.182.494-.236.611-.319.694-.083.083-.2.137-.694.32l-.349.128a.44.44 0 0 0 0 .822l.349.129c.494.183.611.236.694.319.083.083.137.2.32.694l.128.35a.44.44 0 0 0 .822 0l.129-.35c.183-.494.236-.611.319-.694.083-.083.2-.136.694-.32l.35-.128a.44.44 0 0 0 0-.822l-.35-.129c-.494-.183-.611-.236-.694-.319-.083-.083-.136-.2-.32-.694l-.128-.35a.44.44 0 0 0-.41-.284Z" />
    </svg>
    <span>{children}</span>
  </div>
);

/** Accordion.astro: plus/minus icon, header turns white when open; the panel height animates (grid rows). */
export const AutomarkAccordion = ({ question, children }: { question: string; children: ReactNode }) => {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  return (
    <div className="am-accordion" data-open={open}>
      <h3 className="m-0 !font-am !text-base !font-normal">
        <button type="button" aria-expanded={open} aria-controls={panelId} onClick={() => setOpen((value) => !value)} className="am-accordion-header">
          {question}
          <svg className="am-accordion-icon" viewBox="0 0 11 11" fill="none" aria-hidden="true">
            <path d="M.75 5.416h9.333" stroke="#817E84" strokeWidth="1.5" strokeLinecap="round" />
            <path className="am-accordion-vline" d="M5.417 10.083V.75" stroke="#817E84" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        </button>
      </h3>
      <div id={panelId} role="region" aria-label={question} className="am-accordion-panel" aria-hidden={!open}>
        <div>
          <p className="px-8 py-5 text-am-text">{children}</p>
        </div>
      </div>
    </div>
  );
};

/** Footer.astro: logo and tagline, link columns, gradient rule, copyright with the template credit, purple glow. */
export const AutomarkFooter = () => (
  <footer className="am-section relative isolate overflow-hidden !pb-0">
    <div className="am-container pb-10">
      <div className="flex flex-wrap gap-x-10 gap-y-10 lg:justify-between">
        <div className="mb-10 max-w-sm text-lg lg:mb-20">
          <AutomarkLogo />
          <p className="mt-6">Analysez les dépendances Maven de vos projets Java, repérez les vulnérabilités connues et explorez des versions alternatives avec SmartFix.</p>
        </div>
        <FooterColumn title="Produit" links={landingLinks.map((link) => ({ label: link.label, href: link.href }))} />
        <FooterColumn title="Compte" links={[{ label: "Se connecter", to: "/login" }, { label: "Créer un compte", to: "/signup" }]} />
      </div>
    </div>
    <hr className="am-rule" />
    <div className="am-container flex flex-col gap-y-3 py-7 text-sm lg:flex-row lg:items-center lg:justify-between">
      <p>© {new Date().getFullYear()} VulnVerse.</p>
      <p className="text-am-text-dark">
        Design basé sur le template Automark © Themefisher (licence MIT), distribué par ThemeWagon.
      </p>
    </div>
    <div
      aria-hidden="true"
      className="pointer-events-none absolute bottom-0 left-1/2 -z-10 size-[56rem] -translate-x-1/2 translate-y-[55%] blur-2xl"
      style={{ background: "radial-gradient(circle, color-mix(in srgb, #937AFF 30%, transparent) 0%, transparent 80%)" }}
    />
  </footer>
);

type FooterLink = { label: string; href?: string; to?: string };
const FooterColumn = ({ title, links }: { title: string; links: FooterLink[] }) => (
  <div>
    <h2 className="am-footer-label !font-am">{title}</h2>
    <ul className="space-y-4">
      {links.map((link) => (
        <li key={link.label}>
          {link.to ? (
            <Link to={link.to} className="am-footer-link am-focus">{link.label}</Link>
          ) : (
            <a href={link.href} className="am-footer-link am-focus">{link.label}</a>
          )}
        </li>
      ))}
    </ul>
  </div>
);
