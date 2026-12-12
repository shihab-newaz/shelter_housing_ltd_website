"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, FileText, Trash2, Upload } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { acceptFor, UPLOAD_RULES, type UploadKind } from "@/lib/upload-rules";
import { isFailure, uploadFile } from "../api-client";

/**
 * Photos and a brochure chosen on the new-project form. They wait in the
 * browser, since files are stored under the project's id, and upload right
 * after the draft is created (see uploadPendingMedia).
 */
export interface PendingMedia {
  photos: File[];
  brochure: File | null;
}

export const NO_PENDING_MEDIA: PendingMedia = { photos: [], brochure: null };

/** Why the browser can't send this file, or null if it can. The server checks again. */
function problemWith(file: File, kind: UploadKind): string | null {
  const rule = UPLOAD_RULES[kind];
  if (!(file.type in rule.types)) return `That file type isn't accepted. Use ${rule.description}.`;
  if (file.size > rule.maxBytes) return `The file is too large. Use ${rule.description}.`;
  if (file.size === 0) return "The file is empty.";
  return null;
}

function PhotoTile({ file, children }: { file: File; children: ReactNode }) {
  const img = useRef<HTMLImageElement>(null);
  // A preview of the chosen file, released when it leaves the list.
  useEffect(() => {
    const url = URL.createObjectURL(file);
    if (img.current) img.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return (
    <li className="overflow-hidden rounded-md border">
      <div className="relative aspect-[4/3] bg-muted">
        {/* Local previews of files that aren't uploaded yet. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img ref={img} alt={file.name} className="h-full w-full object-cover" />
      </div>
      {children}
    </li>
  );
}

export function PendingPhotos({ photos, onChange, disabled }: { photos: File[]; onChange(photos: File[]): void; disabled?: boolean }) {
  const { toast } = useToast();
  const input = useRef<HTMLInputElement>(null);

  function add(files: FileList | null) {
    const accepted: File[] = [];
    for (const file of Array.from(files ?? [])) {
      const problem = problemWith(file, "image");
      if (problem) toast({ title: `${file.name} wasn't added`, description: problem, variant: "destructive" });
      else accepted.push(file);
    }
    if (accepted.length > 0) onChange([...photos, ...accepted]);
    if (input.current) input.current.value = "";
  }

  function move(index: number, by: -1 | 1) {
    const next = [...photos];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    onChange(next);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          The first photo is the cover on project cards. {UPLOAD_RULES.image.description}.
        </p>
        <Button type="button" variant="secondary" disabled={disabled} onClick={() => input.current?.click()}>
          <Upload className="mr-2 h-4 w-4" aria-hidden /> Add photos
        </Button>
        <input
          ref={input}
          type="file"
          accept={acceptFor("image")}
          multiple
          className="sr-only"
          aria-label="Add photos"
          onChange={(event) => add(event.target.files)}
        />
      </div>
      {photos.length === 0 ? (
        <p className="rounded-md border border-dashed p-8 text-center text-sm text-muted-foreground">
          No photos yet. Until one is added, the site shows the company logo for this project.
        </p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {photos.map((file, index) => (
            <PhotoTile key={`${file.name}-${file.size}-${file.lastModified}-${index}`} file={file}>
              <div className="flex flex-wrap items-center gap-1 p-2">
                <Button type="button" size="icon" variant="secondary" aria-label="Move earlier" disabled={disabled || index === 0} onClick={() => move(index, -1)}>
                  <ArrowLeft className="h-4 w-4" />
                </Button>
                <Button
                  type="button"
                  size="icon"
                  variant="secondary"
                  aria-label="Move later"
                  disabled={disabled || index === photos.length - 1}
                  onClick={() => move(index, 1)}
                >
                  <ArrowRight className="h-4 w-4" />
                </Button>
                {index === 0 && <Badge className="ml-1">Cover</Badge>}
                <Button
                  type="button"
                  size="icon"
                  variant="secondary"
                  className="ml-auto"
                  aria-label={`Remove ${file.name}`}
                  disabled={disabled}
                  onClick={() => onChange(photos.filter((_, i) => i !== index))}
                >
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </div>
            </PhotoTile>
          ))}
        </ul>
      )}
    </div>
  );
}

export function PendingBrochure({ brochure, onChange, disabled }: { brochure: File | null; onChange(brochure: File | null): void; disabled?: boolean }) {
  const { toast } = useToast();
  const input = useRef<HTMLInputElement>(null);

  function choose(file: File | undefined) {
    if (input.current) input.current.value = "";
    if (!file) return;
    const problem = problemWith(file, "brochure");
    if (problem) toast({ title: "Brochure not added", description: problem, variant: "destructive" });
    else onChange(file);
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">Visitors can download it from the project page. {UPLOAD_RULES.brochure.description}.</p>
      <input
        ref={input}
        type="file"
        accept={acceptFor("brochure")}
        className="sr-only"
        aria-label="Choose a brochure PDF"
        onChange={(event) => choose(event.target.files?.[0])}
      />
      <div className="flex flex-wrap items-center gap-2">
        {brochure ? (
          <>
            <span className="inline-flex min-w-0 items-center gap-2 text-sm">
              <FileText className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
              <span className="truncate">{brochure.name}</span>
            </span>
            <Button type="button" variant="secondary" disabled={disabled} onClick={() => input.current?.click()}>
              Replace
            </Button>
            <Button type="button" variant="secondary" disabled={disabled} onClick={() => onChange(null)}>
              Remove
            </Button>
          </>
        ) : (
          <Button type="button" variant="secondary" disabled={disabled} onClick={() => input.current?.click()}>
            <Upload className="mr-2 h-4 w-4" aria-hidden /> Upload brochure
          </Button>
        )}
      </div>
    </div>
  );
}

/**
 * Uploads the chosen files to a just-created project, photos in order (so the
 * first becomes the cover), then the brochure. Returns the names that failed.
 */
export async function uploadPendingMedia(
  projectId: string,
  media: PendingMedia,
  onProgress: (label: string, fraction: number) => void,
): Promise<string[]> {
  const failed: string[] = [];
  for (const [index, file] of media.photos.entries()) {
    const label = `Uploading photo ${index + 1} of ${media.photos.length}`;
    const result = await uploadFile(`/api/admin/projects/${projectId}/images`, "POST", file, (fraction) => onProgress(label, fraction));
    if (isFailure(result)) failed.push(file.name);
  }
  if (media.brochure) {
    const result = await uploadFile(`/api/admin/projects/${projectId}/brochure`, "PUT", media.brochure, (fraction) =>
      onProgress("Uploading the brochure", fraction),
    );
    if (isFailure(result)) failed.push(media.brochure.name);
  }
  return failed;
}
