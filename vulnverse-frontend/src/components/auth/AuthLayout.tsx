import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import "@fontsource-variable/urbanist";
import "@/styles/auth-landscape.css";
import { VulnVerseSymbol } from "@/components/VulnVerseLogo";

type AuthLayoutProps = {
  /** Uppercase title of the white form part ("Connexion", "Inscription"). */
  heading: string;
  /** Welcome title and text of the illustrated violet part. */
  welcome: string;
  intro: string;
  /** Link to the other page, at the bottom of the violet part. */
  switchLink: ReactNode;
  /** Longer form (sign-up): a shorter illustrated part keeps the card on one desktop screen. */
  longForm?: boolean;
  children: ReactNode;
};

/** Stars of the night landscape (percent positions), drawn once; some twinkle, with staggered delays. */
const stars: [number, number, boolean?][] = [
  [26, 23], [5, 27, true], [18, 50], [3.5, 49, true], [24, 57, true], [11, 40, true], [36, 8, true], [44, 16, true],
  [77, 29], [86, 51], [96, 42, true], [62, 63, true], [70, 12, true], [90, 18, true], [58, 33, true], [15, 80, true], [83, 78, true], [52, 88, true],
];
/** Shooting stars: left/top in %, length in px, animation delay in s. */
const meteors: [number, number, number, number][] = [
  [8, 39, 90, 0],
  [14, 59, 60, 3.5],
  [88, 16, 80, 1.8],
  [72, 26, 60, 5.2],
  [87, 13, 50, 7],
];

/** Back and front mountain ranges and the clouds of the page background. */
const Landscape = () => (
  <svg aria-hidden="true" className="absolute inset-0 h-full w-full" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMax slice">
    <defs>
      <linearGradient id="vv-mt-back" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#5a3fb3" />
        <stop offset="1" stopColor="#6c2f9f" stopOpacity="0.2" />
      </linearGradient>
      <linearGradient id="vv-mt-front" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#4a35a8" />
        <stop offset="1" stopColor="#5d2c9c" stopOpacity="0.55" />
      </linearGradient>
      <linearGradient id="vv-mt-right" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#5f42b5" />
        <stop offset="1" stopColor="#7a2f9f" stopOpacity="0.3" />
      </linearGradient>
    </defs>
    {/* clouds */}
    <g fill="#55287f" opacity="0.75">
      <path transform="translate(-20 90)" d="M150 140c0-26 22-44 46-40 8-26 34-40 60-32 18 6 30 22 32 40 18 2 30 16 30 32H150Z" />
      <path d="M236 396c0-20 16-34 36-32 8-22 30-32 52-24 14 6 22 18 24 32 14 2 22 12 22 24H236Z" opacity="0.85" />
      <path d="M1118 344c0-24 20-42 44-38 10-34 44-54 80-44 26 8 42 30 44 56 26 0 44 14 46 26H1118Z" />
    </g>
    {/* back range */}
    <path fill="url(#vv-mt-back)" d="M0 610 120 540 230 470 330 560 470 470 600 560 720 500 820 580 900 540V900H0Z" opacity="0.8" />
    <path fill="url(#vv-mt-right)" d="M760 900 960 640 1120 520 1250 452 1340 500 1440 560V900Z" />
    {/* front range */}
    <path fill="url(#vv-mt-front)" d="M0 900V760L150 640 300 600 420 690 560 760 720 900Z" />
    <path fill="url(#vv-mt-front)" d="M980 900 1130 760 1260 700 1440 800V900Z" opacity="0.85" />
  </svg>
);

/** Illustrated violet top of the card: moon, stars, shooting stars and mountains. */
const CardSky = () => (
  <svg aria-hidden="true" className="absolute inset-0 h-full w-full" viewBox="0 30 400 270" preserveAspectRatio="xMidYMid slice">
    <defs>
      <linearGradient id="vv-card-sky" x1="0" y1="0" x2="0.4" y2="1">
        <stop offset="0" stopColor="#3f2f9c" />
        <stop offset="0.6" stopColor="#56309f" />
        <stop offset="1" stopColor="#7a2d9d" />
      </linearGradient>
      <linearGradient id="vv-card-mt1" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#5640b0" />
        <stop offset="1" stopColor="#6a2f9f" />
      </linearGradient>
      <linearGradient id="vv-card-mt2" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#7a3aa8" />
        <stop offset="1" stopColor="#8a2f9e" />
      </linearGradient>
    </defs>
    <rect y="0" width="400" height="300" fill="url(#vv-card-sky)" />
    <circle cx="298" cy="112" r="50" fill="#8f6ad0" opacity="0.38" />
    <path fill="url(#vv-card-mt1)" d="M0 196 60 168 110 140 160 186 230 232 270 300H0Z" />
    <path fill="url(#vv-card-mt2)" d="M150 300 230 238 300 198 350 230 400 262V300Z" opacity="0.9" />
    <path fill="#82309f" d="M90 300 170 262 230 280 300 300Z" opacity="0.55" />
    <g fill="#fff">
      <circle cx="70" cy="40" r="1" opacity="0.8" /><circle cx="130" cy="62" r="1.2" /><circle cx="210" cy="30" r="0.9" opacity="0.7" />
      <circle cx="330" cy="160" r="1" opacity="0.8" /><circle cx="40" cy="150" r="0.9" opacity="0.7" />
      <circle cx="372" cy="110" r="1" opacity="0.8" />
    </g>
  </svg>
);

/**
 * Frame of the sign-in and sign-up pages: violet night landscape (stars, shooting stars, clouds, mountains) and a
 * vertical card in two parts, an illustrated violet welcome and a white form. Purely visual: the pages keep their
 * own form logic (connecter / inscrire through the session).
 */
const AuthLayout = ({ heading, welcome, intro, switchLink, longForm = false, children }: AuthLayoutProps) => (
  <div className="vv-auth relative isolate min-h-dvh overflow-hidden">
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
      <Landscape />
      {stars.map(([left, top, small], index) => (
        <span key={`${left}-${top}`} className={small ? "vv-star is-small" : "vv-star"} style={{ left: `${left}%`, top: `${top}%`, animationDelay: `${(index % 6) * 0.55}s` }} />
      ))}
      {meteors.map(([left, top, length, delay]) => (
        <span key={`${left}-${top}`} className="vv-meteor" style={{ left: `${left}%`, top: `${top}%`, width: length, animationDelay: `${delay}s` }} />
      ))}
    </div>

    <Link
      to="/"
      aria-label="VulnVerse : retour à l’accueil"
      className="vv-focus absolute left-4 top-4 z-10 grid size-12 place-items-center rounded-full bg-[#2c1a55]/80 text-white shadow-lg transition-colors hover:bg-[#2c1a55] sm:left-6 sm:top-5 sm:size-14"
    >
      <VulnVerseSymbol className="size-8 sm:size-9" tone="onDark" />
    </Link>

    <main id="main-content" tabIndex={-1} className="flex min-h-dvh items-center justify-center px-4 pb-4 pt-[4.25rem] focus:outline-none sm:py-[min(2.5rem,4dvh)]">
      <div className={`vv-card w-full overflow-hidden ${longForm ? "max-w-[42rem]" : "max-w-[36rem]"} shadow-[0_30px_70px_-20px_rgba(30,10,70,0.75)]`}>
        <section aria-labelledby="auth-welcome" className={`relative flex flex-col justify-between overflow-hidden px-8 pb-6 text-white sm:px-12 ${longForm ? "min-h-[10rem] pt-8 sm:min-h-[min(15rem,30dvh)] sm:pt-[min(3.5rem,6dvh)]" : "min-h-[15rem] pt-14 sm:min-h-[min(21rem,42dvh)] sm:pt-[min(6rem,11dvh)]"}`}>
          <CardSky />
          <span aria-hidden="true" className="vv-meteor" style={{ left: "62%", top: "24%", width: 40, animationDelay: "2.4s" }} />
          <span aria-hidden="true" className="vv-meteor" style={{ left: "80%", top: "40%", width: 34, animationDelay: "6s" }} />
          <div className="relative">
            <h1 id="auth-welcome" className="text-2xl font-normal tracking-wide sm:text-[1.6rem]">{welcome}</h1>
            <p className="mt-2 max-w-[22rem] text-[13px] leading-relaxed text-white/85">{intro}</p>
          </div>
          <p className="relative mt-5 text-sm sm:mt-8">{switchLink}</p>
        </section>
        <section aria-labelledby="auth-heading" className={`bg-[var(--auth-paper)] px-6 sm:px-12 ${longForm ? "pb-6 pt-6 sm:pb-[min(2.75rem,5dvh)] sm:pt-[min(2.25rem,4dvh)]" : "pb-10 pt-9 sm:pb-[min(4rem,7dvh)] sm:pt-[min(3rem,5dvh)]"}`}>
          <h2 id="auth-heading" className="text-center text-lg font-medium uppercase tracking-[0.08em] text-[var(--auth-purple)]">{heading}</h2>
          <div className={`mx-auto ${longForm ? "mt-5 max-w-[34rem] sm:mt-6" : "mt-7 max-w-[20rem]"}`}>{children}</div>
        </section>
      </div>
    </main>
  </div>
);

export default AuthLayout;
