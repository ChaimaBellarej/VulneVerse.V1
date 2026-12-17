import { useEffect, type RefObject } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

/**
 * GSAP animations of the Automark landing (public/scripts/animations.js), scoped to the page root and reverted on
 * unmount: the hero enters step by step, the product showcase starts tilted and straightens while scrolling
 * (heroVideo), and sections reveal once as they come into view. Nothing runs when the user prefers reduced
 * motion: content is then shown immediately.
 */
export const useAutomarkMotion = (root: RefObject<HTMLElement>) => {
  useEffect(() => {
    const scope = root.current;
    if (!scope) return;
    const mm = gsap.matchMedia(scope);

    mm.add(
      {
        xl: "(min-width: 1280px) and (prefers-reduced-motion: no-preference)",
        smaller: "(max-width: 1279px) and (prefers-reduced-motion: no-preference)",
      },
      (context) => {
        const { xl } = context.conditions as { xl: boolean };

        gsap.from("[data-am-hero-item]", { y: 24, opacity: 0, filter: "blur(6px)", duration: 0.9, ease: "power3.out", stagger: 0.12, delay: 0.15 });

        const showcase = scope.querySelector("[data-am-showcase]");
        if (showcase) {
          gsap.set(showcase, { scale: 0.8, rotationX: xl ? 10 : 15, y: xl ? -40 : 0, transformOrigin: "50% 0%" });
          gsap.to(showcase, {
            scale: 1,
            rotationX: 0,
            y: 0,
            ease: "none",
            scrollTrigger: { trigger: showcase, start: "20% 95%", end: xl ? "0% 30%" : "0% 40%", scrub: true },
          });
        }

        // Only what is still below the fold is hidden first, so nothing already on screen (or scrolled past) can stay invisible.
        const pending = gsap.utils.toArray<HTMLElement>("[data-am-reveal]").filter((element) => element.getBoundingClientRect().top > window.innerHeight);
        gsap.set(pending, { opacity: 0, y: 40 });
        ScrollTrigger.batch(pending, {
          start: "top 88%",
          once: true,
          onEnter: (elements) => gsap.to(elements, { y: 0, opacity: 1, duration: 0.9, ease: "power3.out", stagger: 0.12, overwrite: true }),
        });
      },
    );

    // Layout shifts (fonts, images) move the trigger points: refresh once everything has loaded.
    const refresh = () => ScrollTrigger.refresh();
    window.addEventListener("load", refresh);
    const timer = window.setTimeout(refresh, 600);
    return () => {
      window.removeEventListener("load", refresh);
      window.clearTimeout(timer);
      mm.revert();
    };
  }, [root]);
};
