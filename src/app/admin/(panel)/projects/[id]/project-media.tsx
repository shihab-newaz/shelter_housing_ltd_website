"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { ArrowLeft, ArrowRight, FileText, Star, Trash2, Upload } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { mediaUrl } from "@/lib/media";
import { acceptFor, UPLOAD_RULES } from "@/lib/upload-rules";
import { cn } from "@/lib/utils";
import { callApi, isFailure, uploadFile } from "../../api-client";
import { cardClass } from "../../styles";

export interface MediaImage {
  id: string;
  key: string;
  alt: string;
  isCover: boolean;
}

interface UploadState {
  name: string;
  progress: number;
}

function ProgressBar({ upload }: { upload: UploadState }) {
  return (
    <div className="space-y-1 text-sm" aria-live="polite">
      <div className="flex justify-between gap-2 text-muted-foreground">
        <span className="truncate">{upload.name}</span>
        <span>{Math.round(upload.progress * 100)}%</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-muted">
        <div className="h-full bg-primary transition-[width]" style={{ width: `${upload.progress * 100}%` }} />
      </div>
    </div>
  );
}

/** Gallery: upload photos, reorder them, choose the cover, remove them. */
export function ProjectPhotos({ projectId, images }: { projectId: string; images: MediaImage[] }) {
  const router = useRouter();
  const { toast } = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [pending, startTransition] = useTransition();
  const [upload, setUpload] = useState<UploadState | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  // Local copy so moves show instantly; replaced whenever the server sends a fresh list.
  const [items, setItems] = useState(images);
  const [source, setSource] = useState(images);
  if (source !== images) {
    setSource(images);
    setItems(images);
  }
  const busy = pending || upload !== null;

  async function addFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    let added = 0;
    for (const file of Array.from(files)) {
      setUpload({ name: file.name, progress: 0 });
      const result = await uploadFile(`/api/admin/projects/${projectId}/images`, "POST", file, (progress) =>
        setUpload({ name: file.name, progress }),
      );
      if (isFailure(result)) toast({ title: `${file.name} wasn't added`, description: result.error, variant: "destructive" });
      else added++;
    }
    setUpload(null);
    if (input.current) input.current.value = "";
    if (added > 0) toast({ title: added === 1 ? "Photo added" : `${added} photos added` });
    router.refresh();
  }

  function act(path: string, init: RequestInit, done?: string) {
    startTransition(async () => {
      const result = await callApi(path, init);
      if (isFailure(result)) toast({ title: "Not saved", description: result.error, variant: "destructive" });
      else if (done) toast({ title: done });
      setConfirming(null);
      router.refresh();
    });
  }

  function move(index: number, by: -1 | 1) {
    const next = [...items];
    const [item] = next.splice(index, 1);
    next.splice(index + by, 0, item);
    setItems(next);
    act(`/api/admin/projects/${projectId}/images/order`, { method: "PUT", body: JSON.stringify({ ids: next.map((image) => image.id) }) });
  }

  return (
    <section className={cn(cardClass, "space-y-4 p-6")}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-semibold">Photos</h2>
          <p className="text-sm text-muted-foreground">
            The cover is shown on project cards; the rest follow in this order on the project page. {UPLOAD_RULES.image.description}.
          </p>
        </div>
        <Button type="button" variant="secondary" disabled={busy} onClick={() => input.current?.click()}>
          <Upload className="mr-2 h-4 w-4" aria-hidden /> Add photos
        </Button>
        <input
          ref={input}
          type="file"
          accept={acceptFor("image")}
          multiple
          className="sr-only"
          aria-label="Add photos"
          onChange={(event) => addFiles(event.target.files)}
        />
      </div>

      {upload && <ProgressBar upload={upload} />}

      {items.length === 0 ? (
        <p className="rounded-md border border-dashed p-8 text-center text-sm text-muted-foreground">
          No photos yet. Until one is added, the site shows the company logo for this project.
        </p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((image, index) => (
            <li key={image.id} className="overflow-hidden rounded-md border">
              <div className="relative aspect-[4/3] bg-muted">
                {/* Admin thumbnails load the stored file directly. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={mediaUrl(image.key)} alt={image.alt} className="h-full w-full object-cover" loading="lazy" />
                {image.isCover && <Badge className="absolute left-2 top-2">Cover</Badge>}
              </div>
              <div className="flex flex-wrap items-center gap-1 p-2">
                <Button size="icon" variant="secondary" aria-label="Move earlier" disabled={busy || index === 0} onClick={() => move(index, -1)}>
                  <ArrowLeft className="h-4 w-4" />
                </Button>
                <Button
                  size="icon"
                  variant="secondary"
                  aria-label="Move later"
                  disabled={busy || index === items.length - 1}
                  onClick={() => move(index, 1)}
                >
                  <ArrowRight className="h-4 w-4" />
                </Button>
                {!image.isCover && (
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={busy}
                    onClick={() => act(`/api/admin/projects/${projectId}/images/${image.id}/cover`, { method: "POST" }, "Cover changed")}
                  >
                    <Star className="mr-1 h-4 w-4" aria-hidden /> Make cover
                  </Button>
                )}
                <span className="ml-auto">
                  {confirming === image.id ? (
                    <span className="inline-flex items-center gap-1 text-sm">
                      <Button
                        size="sm"
                        variant="destructive"
                        disabled={busy}
                        onClick={() => act(`/api/admin/projects/${projectId}/images/${image.id}`, { method: "DELETE" }, "Photo removed")}
                      >
                        Remove
                      </Button>
                      <Button size="sm" variant="secondary" disabled={busy} onClick={() => setConfirming(null)}>
                        Cancel
                      </Button>
                    </span>
                  ) : (
                    <Button size="icon" variant="secondary" aria-label="Remove photo" disabled={busy} onClick={() => setConfirming(image.id)}>
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  )}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Upload, replace or remove the brochure PDF. */
export function ProjectBrochure({ projectId, brochureKey }: { projectId: string; brochureKey: string | null }) {
  const router = useRouter();
  const { toast } = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [pending, startTransition] = useTransition();
  const [upload, setUpload] = useState<UploadState | null>(null);
  const [confirming, setConfirming] = useState(false);
  const busy = pending || upload !== null;

  async function send(file: File | undefined) {
    if (!file) return;
    setUpload({ name: file.name, progress: 0 });
    const result = await uploadFile(`/api/admin/projects/${projectId}/brochure`, "PUT", file, (progress) =>
      setUpload({ name: file.name, progress }),
    );
    setUpload(null);
    if (input.current) input.current.value = "";
    if (isFailure(result)) toast({ title: "Brochure not saved", description: result.error, variant: "destructive" });
    else toast({ title: brochureKey ? "Brochure replaced" : "Brochure added" });
    router.refresh();
  }

  function remove() {
    startTransition(async () => {
      const result = await callApi(`/api/admin/projects/${projectId}/brochure`, { method: "DELETE" });
      if (isFailure(result)) toast({ title: "Not removed", description: result.error, variant: "destructive" });
      else toast({ title: "Brochure removed" });
      setConfirming(false);
      router.refresh();
    });
  }

  return (
    <section className={cn(cardClass, "space-y-4 p-6")}>
      <div>
        <h2 className="font-display text-xl font-semibold">Brochure</h2>
        <p className="text-sm text-muted-foreground">Visitors can download it from the project page. {UPLOAD_RULES.brochure.description}.</p>
      </div>
      <input
        ref={input}
        type="file"
        accept={acceptFor("brochure")}
        className="sr-only"
        aria-label="Choose a brochure PDF"
        onChange={(event) => send(event.target.files?.[0])}
      />
      {upload && <ProgressBar upload={upload} />}
      <div className="flex flex-wrap items-center gap-2">
        {brochureKey ? (
          <>
            <Button variant="secondary" asChild>
              <a href={mediaUrl(brochureKey)} target="_blank" rel="noreferrer">
                <FileText className="mr-2 h-4 w-4" aria-hidden /> Open current brochure
              </a>
            </Button>
            <Button type="button" variant="secondary" disabled={busy} onClick={() => input.current?.click()}>
              Replace
            </Button>
            {confirming ? (
              <span className="inline-flex items-center gap-2 text-sm">
                Remove the brochure?
                <Button size="sm" variant="destructive" disabled={busy} onClick={remove}>
                  Remove
                </Button>
                <Button size="sm" variant="secondary" disabled={busy} onClick={() => setConfirming(false)}>
                  Cancel
                </Button>
              </span>
            ) : (
              <Button type="button" variant="destructive" className="" disabled={busy} onClick={() => setConfirming(true)}>
                Remove
              </Button>
            )}
          </>
        ) : (
          <Button type="button" variant="secondary" disabled={busy} onClick={() => input.current?.click()}>
            <Upload className="mr-2 h-4 w-4" aria-hidden /> Upload brochure
          </Button>
        )}
      </div>
    </section>
  );
}
