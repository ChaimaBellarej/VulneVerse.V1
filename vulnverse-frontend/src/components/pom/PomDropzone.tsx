import { useRef, useState, type DragEvent, type ReactNode } from "react";
import { AlertTriangle, FileCode2, Loader2, ShieldCheck, Upload } from "lucide-react";
import { cn } from "@/lib/utils";

type PomDropzoneProps = {
  onFile: (file: File) => void;
  /** Message shown under the zone (unreadable or refused file). */
  error?: string | null;
  busy?: boolean;
  /** Smaller variant (less vertical padding). */
  compact?: boolean;
  title?: string;
  subtitle?: ReactNode;
  className?: string;
  /** Extra content at the bottom of the card (e.g. the manual alternative). */
  footer?: ReactNode;
};

/**
 * Drop zone for a pom.xml in a Smart Home card: dashed area with the brand icon tile, a regular file button
 * (keyboard and mobile friendly) and real drag and drop. The caller reads the file and sends it to resoudrePom.
 */
const PomDropzone = ({
  onFile,
  error,
  busy = false,
  compact = false,
  title = "Déposez votre pom.xml",
  subtitle = "Vous vérifierez les dépendances détectées avant de les importer.",
  className,
  footer,
}: PomDropzoneProps) => {
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const depth = useRef(0);

  const take = (files: FileList | null) => {
    const file = files?.[0];
    if (file && !busy) onFile(file);
  };

  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    depth.current = 0;
    setDragging(false);
    take(event.dataTransfer.files);
  };

  return (
    <div className={cn("rounded-2xl bg-card p-4 shadow-sm ring-1 ring-border sm:p-5", className)}>
      <div
        onDragEnter={(event) => {
          event.preventDefault();
          depth.current += 1;
          setDragging(true);
        }}
        onDragOver={(event) => event.preventDefault()}
        onDragLeave={() => {
          depth.current = Math.max(0, depth.current - 1);
          if (depth.current === 0) setDragging(false);
        }}
        onDrop={onDrop}
        aria-busy={busy}
        className={cn(
          "flex flex-col items-center gap-4 rounded-xl border-2 border-dashed text-center transition-colors duration-200 md:flex-row md:text-left",
          compact ? "px-4 py-5 md:px-6" : "px-5 py-8 md:px-8 md:py-10",
          dragging ? "border-brand bg-brand/10" : "border-border bg-background hover:border-brand/60",
        )}
      >
        <span aria-hidden="true" className="grid size-12 flex-none place-items-center rounded-xl bg-brand text-white">
          {busy ? <Loader2 className="size-5 motion-safe:animate-spin" /> : dragging ? <FileCode2 className="size-5" /> : <Upload className="size-5" />}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-balance text-base font-semibold text-foreground">{dragging ? "Relâchez pour lire le fichier" : title}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>
          <p className="mt-2 flex items-center justify-center gap-1.5 text-xs text-muted-foreground md:justify-start">
            <ShieldCheck className="size-3.5 flex-none text-success" aria-hidden="true" />
            Envoyé au serveur VulnVerse pour résoudre les versions · 1 Mo maximum
          </p>
        </div>
        <div className="flex flex-none flex-col items-center gap-1.5">
          <button
            type="button"
            disabled={busy}
            onClick={() => input.current?.click()}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-brand px-4 text-sm font-medium text-brand-foreground transition-colors hover:bg-brand/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:opacity-70"
          >
            <Upload className="size-4" aria-hidden="true" /> {busy ? "Résolution des versions…" : "Choisir mon pom.xml"}
          </button>
          <span className="text-xs text-muted-foreground">ou glissez-le dans cette zone</span>
        </div>
        <input
          ref={input}
          type="file"
          accept=".xml,application/xml,text/xml"
          className="sr-only"
          tabIndex={-1}
          aria-label="Choisir un fichier pom.xml"
          onChange={(event) => {
            take(event.target.files);
            event.target.value = "";
          }}
        />
      </div>
      {error && (
        <p role="alert" className="mt-3 flex gap-2 rounded-xl bg-danger/10 px-4 py-3 text-sm text-foreground ring-1 ring-danger/30">
          <AlertTriangle className="mt-0.5 size-4 flex-none text-danger" aria-hidden="true" />
          {error}
        </p>
      )}
      {footer}
    </div>
  );
};

export default PomDropzone;
