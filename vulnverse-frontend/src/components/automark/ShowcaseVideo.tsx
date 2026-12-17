import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";

/**
 * Product showcase of the landing page (VideoShowcase.astro in Automark): the recorded VulnVerse demo, muted and
 * looping, inside the tilted frame. Files expected in public/landing/:
 * vulnverse-showcase.mp4 and vulnverse-demo-poster.webp.
 *
 * - The still image is always underneath, so the hero never waits for the video, and stays as the fallback when the
 *   video is missing or cannot play (the page then looks exactly as before).
 * - The video is only fetched once the frame comes near the viewport.
 * - Autoplay only without prefers-reduced-motion; otherwise, or when the browser blocks it, a play button is shown.
 * - A discreet pause button stays available while it plays (moving content longer than 5 s).
 */
const VIDEO = "/landing/vulnverse-showcase.mp4";
const POSTER = "/landing/vulnverse-demo-poster.webp";
const STILL = "/landing/vulnverse-dashboard.webp";

type State = "idle" | "playing" | "paused" | "unavailable";

const prefersReducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const ShowcaseVideo = () => {
  const frame = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [load, setLoad] = useState(false);
  const [state, setState] = useState<State>("idle");
  const [poster, setPoster] = useState(POSTER);
  // True once the video file really delivered a frame: only then does the caption speak of the demo.
  const [ready, setReady] = useState(false);
  // The poster is extracted from the video: once it has loaded, the demo files are in place.
  const [posterOk, setPosterOk] = useState(false);

  // Fetch the video only when the showcase approaches the viewport.
  useEffect(() => {
    const element = frame.current;
    if (!element) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setLoad(true);
          observer.disconnect();
        }
      },
      { rootMargin: "200px 0px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const element = video.current;
    if (!load || !element) return;
    if (prefersReducedMotion()) {
      setState("paused");
      return;
    }
    element.play().then(
      () => setState("playing"),
      () => setState((current) => (current === "unavailable" ? current : "paused")),
    );
  }, [load]);

  const toggle = () => {
    const element = video.current;
    if (!element) return;
    if (element.paused) {
      element.play().then(() => setState("playing"), () => setState("paused"));
    } else {
      element.pause();
      setState("paused");
    }
  };

  const hasVideo = state !== "unavailable";
  const shown = hasVideo && ready;
  const demo = hasVideo && (ready || posterOk);

  return (
    <figure className="flex w-full flex-col items-center [perspective:1000px] xl:[perspective:2000px]">
      <div
        ref={frame}
        data-am-showcase
        className="relative mx-auto aspect-video w-full max-w-[70rem] overflow-hidden rounded-[1.25rem] bg-am-light shadow-[0_40px_120px_-40px_rgba(77,54,208,0.65)] ring-1 ring-white/10 sm:rounded-[2rem]"
      >
        {/* Still image: poster of the video when it exists, otherwise the dashboard screenshot. */}
        <img
          src={hasVideo ? poster : STILL}
          onLoad={() => setPosterOk(poster === POSTER)}
          onError={() => setPoster(STILL)}
          width={2880}
          height={1620}
          alt={hasVideo ? "" : "Vue d’ensemble de VulnVerse : projets récents, vulnérabilités signalées, état des analyses."}
          aria-hidden={hasVideo ? true : undefined}
          className="absolute inset-0 block size-full object-cover"
          {...{ fetchpriority: "high" }}
        />
        {hasVideo && (
          <video
            ref={video}
            autoPlay={load && !prefersReducedMotion()}
            muted
            loop
            playsInline
            preload="none"
            disablePictureInPicture
            aria-label="Démonstration de VulnVerse avec des données d’exemple : tableau de bord, projets, import d’un pom.xml, analyse des vulnérabilités et SmartFix."
            onLoadedData={() => setReady(true)}
            onPlaying={() => setState("playing")}
            onError={() => setState("unavailable")}
            className={`absolute inset-0 block size-full object-cover transition-opacity duration-700 ${shown ? "opacity-100" : "opacity-0"}`}
          >
            {load && <source src={VIDEO} type="video/mp4" onError={() => setState("unavailable")} />}
          </video>
        )}
        {demo && load && state === "paused" && (
          <button
            type="button"
            onClick={toggle}
            aria-label="Lire la démonstration"
            className="am-focus group absolute inset-0 grid place-items-center bg-am-dark/40 transition-colors hover:bg-am-dark/30"
          >
            <span className="relative grid size-20 place-items-center rounded-full bg-white/90 transition-transform duration-300 group-hover:scale-110 sm:size-24">
              <span aria-hidden="true" className="absolute inset-0 scale-90 rounded-full border-2 border-am-primary border-y-transparent motion-safe:animate-spin [animation-duration:3s]" />
              <Play className="ml-1 size-8 fill-am-primary-light text-am-primary-light sm:size-9" aria-hidden="true" />
            </span>
          </button>
        )}
        {state === "playing" && (
          <button
            type="button"
            onClick={toggle}
            aria-label="Mettre la démonstration en pause"
            className="am-focus absolute bottom-2 right-2 grid size-8 place-items-center rounded-full bg-am-dark/55 text-white opacity-70 backdrop-blur transition-opacity hover:opacity-100 focus-visible:opacity-100 sm:bottom-5 sm:right-5 sm:size-10"
          >
            <Pause className="size-3.5 sm:size-4" aria-hidden="true" />
          </button>
        )}
      </div>
      <figcaption className="mt-5 text-center text-sm text-am-text-dark">
        {demo ? "Démonstration de VulnVerse, enregistrée dans l’application avec des données d’exemple." : "Aperçu de l’interface VulnVerse, avec des données d’exemple."}
      </figcaption>
    </figure>
  );
};

export default ShowcaseVideo;
