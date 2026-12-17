import { useId } from "react";

/**
 * VulnVerse logo: a violet ribbon "V" holding a radar dome and a checked shield, followed by "ulnVerse".
 * Vector redraw of the brand image; the word is drawn as paths (Urbanist ExtraBold, SIL OFL 1.1), so it looks the
 * same everywhere without loading a font.
 *
 * Tones: "brand" on light backgrounds, "onDark" on dark backgrounds, "onBrand" (white) on the violet sidebar.
 */
export type LogoTone = "brand" | "onDark" | "onBrand";

const palettes: Record<LogoTone, { left: [string, string]; right: [string, string]; dome: [string, string, string]; shield: string; word: string }> = {
  brand: { left: ["#4a17a6", "#26085f"], right: ["#a47bff", "#6b2fe2"], dome: ["#e4d8ff", "#8b5cf6", "#5b21b6"], shield: "#3b0f86", word: "#2e0f6e" },
  onDark: { left: ["#7444f2", "#4c1cbc"], right: ["#cdb6ff", "#8b5cf6"], dome: ["#ede5ff", "#a78bfa", "#6d28d9"], shield: "#4c1aa8", word: "#ffffff" },
  onBrand: { left: ["#ffffff", "#d6c8ff"], right: ["#ffffff", "#ece4ff"], dome: ["#ffffff", "#c4b5fd", "#8b5cf6"], shield: "#5b21b6", word: "#ffffff" },
};

const WORD_PATH =
  "M80 -364.5V-1000H368V-444.3Q368 -394.7 392.3 -354Q416.5 -313.4 457.2 -289.6Q497.9 -265.8 546.5 -265.8Q596.2 -265.8 636.8 -289.6Q677.4 -313.4 701.2 -354Q725 -394.7 725 -444.3V-1000H1013L1014 0H726L725 -70.6Q674.8 -25.2 609.2 0.4Q543.7 26 470.5 26Q363.1 26 274.2 -26.7Q185.4 -79.4 132.7 -167.8Q80 -256.1 80 -364.5ZM1144 0V-1500H1432V0ZM2536 -637.5V0H2248V-557.7Q2248 -607.3 2223.7 -648Q2199.4 -688.6 2159.3 -712.4Q2119.1 -736.2 2069.4 -736.2Q2019.9 -736.2 1979.2 -712.4Q1938.5 -688.6 1914.7 -648Q1890.9 -607.3 1890.9 -557.7V0H1602.9L1602 -1000H1890L1890.9 -931.4Q1941.1 -976.8 2006.7 -1002.4Q2072.3 -1028 2145.5 -1028Q2253.8 -1028 2342.2 -975.3Q2430.6 -922.6 2483.3 -834.2Q2536 -745.9 2536 -637.5ZM3150 0 2642 -1400H2947.3L3335.8 -331.4L3724.4 -1400H4029.7L3521.6 0ZM4616 26Q4478 26 4364.5 -45Q4251 -116 4183.5 -236Q4116 -355.9 4116 -500.9Q4116 -610 4155 -705.5Q4194 -801 4262.5 -873.5Q4331 -946 4422 -987Q4513 -1028 4616 -1028Q4735.3 -1028 4834.4 -976.1Q4933.4 -924.3 5001.8 -835.6Q5070.3 -746.9 5099.7 -635.3Q5129.1 -523.8 5107.4 -404.5H4426.8Q4440.6 -364.9 4466 -333Q4491.4 -301 4529 -282Q4566.5 -263 4616 -262Q4664.2 -261.1 4704.9 -283.5Q4745.7 -305.9 4775.2 -344.1L5068.9 -276Q5008 -143 4887 -58.5Q4766 26 4616 26ZM4416.3 -616.4H4816.5Q4803.1 -663.2 4773.4 -699.5Q4743.8 -735.9 4703.3 -756.9Q4662.8 -778 4616 -778Q4570.2 -778 4529.7 -757Q4489.2 -736 4460.1 -699.7Q4431 -663.3 4416.3 -616.4ZM5226.9 0 5226 -1000H5514L5514.9 -931.4Q5565.1 -976.8 5630.7 -1002.4Q5696.3 -1028 5769.5 -1028Q5823.8 -1028 5879.6 -1012.1L5766.2 -720.5Q5730.7 -736.2 5693.4 -736.2Q5643.9 -736.2 5603.2 -712.4Q5562.5 -688.6 5538.7 -648Q5514.9 -607.3 5514.9 -557.7V0ZM6239.6 18.1Q6163.1 11.5 6092.5 -14.7Q6021.9 -40.8 5966.7 -86.1Q5911.5 -131.3 5880 -196L6122.2 -299.8Q6132.6 -286.7 6152.5 -269Q6172.4 -251.3 6202.1 -237.8Q6231.7 -224.3 6271.9 -224.3Q6300.6 -224.3 6327.2 -230.9Q6353.8 -237.5 6370.7 -253.3Q6387.5 -269 6387.5 -296Q6387.5 -326 6365.9 -341.8Q6344.2 -357.6 6313.3 -365Q6282.3 -372.4 6254.8 -377.3Q6164.5 -392.5 6083.1 -434.4Q6001.6 -476.3 5950.1 -543.8Q5898.6 -611.2 5898.6 -702.8Q5898.6 -804.9 5951.5 -879.2Q6004.4 -953.6 6089.7 -993.8Q6175.1 -1034 6273.8 -1034Q6391.2 -1034 6490.7 -985.6Q6590.3 -937.2 6652.9 -847.4L6426.1 -712.9Q6413.7 -729.8 6394.5 -746.4Q6375.4 -763 6350.9 -774.9Q6326.4 -786.8 6298.5 -789.7Q6261.3 -792.5 6231.8 -786Q6202.2 -779.4 6184.9 -761.3Q6167.6 -743.2 6167.6 -710.4Q6167.6 -679.5 6195.9 -665.3Q6224.3 -651.1 6260.9 -644.3Q6297.5 -637.4 6323.2 -629.2Q6409.6 -601.1 6485.9 -556.7Q6562.2 -512.3 6608.9 -449Q6655.6 -385.7 6652.7 -299.8Q6652.7 -200.6 6593.2 -125.2Q6533.6 -49.9 6439.3 -11.2Q6345 27.5 6239.6 18.1ZM7193 26Q7055 26 6941.5 -45Q6828 -116 6760.5 -236Q6693 -355.9 6693 -500.9Q6693 -610 6732 -705.5Q6771 -801 6839.5 -873.5Q6908 -946 6999 -987Q7090 -1028 7193 -1028Q7312.3 -1028 7411.4 -976.1Q7510.4 -924.3 7578.8 -835.6Q7647.3 -746.9 7676.7 -635.3Q7706.1 -523.8 7684.4 -404.5H7003.8Q7017.6 -364.9 7043 -333Q7068.4 -301 7106 -282Q7143.5 -263 7193 -262Q7241.2 -261.1 7281.9 -283.5Q7322.7 -305.9 7352.2 -344.1L7645.9 -276Q7585 -143 7464 -58.5Q7343 26 7193 26ZM6993.3 -616.4H7393.5Q7380.1 -663.2 7350.4 -699.5Q7320.8 -735.9 7280.3 -756.9Q7239.8 -778 7193 -778Q7147.2 -778 7106.7 -757Q7066.2 -736 7037.1 -699.7Q7008 -663.3 6993.3 -616.4Z";

/** The "V" mark, drawn in a 138 × 114 box starting at (0, 6). */
const Mark = ({ tone }: { tone: LogoTone }) => {
  const id = useId().replace(/:/g, "");
  const p = palettes[tone];
  return (
    <>
      <defs>
        <linearGradient id={`${id}l`} x1="0" y1="0" x2=".7" y2="1">
          <stop offset="0" stopColor={p.left[0]} />
          <stop offset="1" stopColor={p.left[1]} />
        </linearGradient>
        <linearGradient id={`${id}r`} x1="1" y1="0" x2=".3" y2="1">
          <stop offset="0" stopColor={p.right[0]} />
          <stop offset="1" stopColor={p.right[1]} />
        </linearGradient>
        <radialGradient id={`${id}d`} cx="69" cy="28" r="62" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor={p.dome[0]} />
          <stop offset=".55" stopColor={p.dome[1]} />
          <stop offset="1" stopColor={p.dome[2]} />
        </radialGradient>
        <clipPath id={`${id}c`}>
          <circle cx="69" cy="62" r="54" />
        </clipPath>
        <clipPath id={`${id}w`}>
          <path d="M-12 -2H150L69 92Z" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${id}w)`}>
        <circle cx="69" cy="62" r="54" fill={`url(#${id}d)`} />
        <g clipPath={`url(#${id}c)`} fill="none" stroke="#fff" strokeLinecap="round" strokeOpacity=".6" strokeWidth="1.5">
          <path d="M15 40Q69 22 123 40M15 22Q69 4 123 22M69 8V116" />
          <ellipse cx="69" cy="62" rx="20" ry="54" />
          <ellipse cx="69" cy="62" rx="40" ry="54" />
        </g>
      </g>
      <g fill="#fff">
        <circle cx="49" cy="31" r="2.2" />
        <circle cx="89" cy="31" r="2.2" />
        <circle cx="69" cy="20" r="2" />
        <circle cx="69" cy="8" r="1.6" fillOpacity=".8" />
      </g>
      <path d="M0 6H34Q47 48 69 88V118Q28 64 0 6Z" fill={`url(#${id}l)`} />
      <path d="M138 6H104Q91 48 69 88V118Q110 64 138 6Z" fill={`url(#${id}r)`} />
      <path d="M69 52 83 57V68C83 77 77 83 69 86 61 83 55 77 55 68V57Z" fill={p.shield} stroke="#fff" strokeWidth="2.4" strokeLinejoin="round" />
      <path d="m62.5 68.5 4.6 4.6 8.6-9" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </>
  );
};

type LogoProps = { className?: string; tone?: LogoTone };

/** The "V" mark alone (sidebar collapsed, favicons, badges). Decorative: label the surrounding link instead. */
export const VulnVerseSymbol = ({ className = "h-9 w-9", tone = "onDark" }: LogoProps) => (
  <svg viewBox="-2 4 142 116" className={className} aria-hidden="true" focusable="false">
    <Mark tone={tone} />
  </svg>
);

/** Full logo: the "V" mark followed by "ulnVerse", read as "VulnVerse". */
export const VulnVerseWordmark = ({ className = "h-9 w-auto", tone = "onDark" }: LogoProps) => (
  <svg viewBox="0 4 450 116" className={className} role="img" aria-label="VulnVerse" focusable="false">
    <Mark tone={tone} />
    <path transform="translate(130.80 94) scale(0.04)" fill={palettes[tone].word} d={WORD_PATH} />
  </svg>
);

/** Logo of the former public pages (header, footer, security preview), on a light background. */
const VulnVerseLogo = ({ className = "h-9 w-auto" }: { className?: string }) => <VulnVerseWordmark className={className} tone="brand" />;

export default VulnVerseLogo;
