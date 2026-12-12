"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent, type ReactNode } from "react";
import { ArrowDown, ArrowUp, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import {
  ELEVATOR_SUGGESTIONS,
  PARKING_SUGGESTIONS,
  STATUS_LABELS,
  fieldErrorsFrom,
  projectInputSchema,
} from "@/lib/project-form";
import { PROJECT_STATUSES, type ProjectStatusValue } from "@/lib/project-status";
import { slugify } from "@/lib/slug";
import { cn } from "@/lib/utils";
import { callApi, isFailure } from "../api-client";
import { cardClass, selectClass } from "../styles";
import { NO_PENDING_MEDIA, PendingBrochure, PendingPhotos, uploadPendingMedia, type PendingMedia } from "./pending-media";

/** The form's state: everything is a string while editing, except the list and the checkbox. */
export interface ProjectFormValues {
  title: string;
  slug: string;
  location: string;
  status: ProjectStatusValue;
  featured: boolean;
  landArea: string;
  buildingHeight: string;
  floors: string;
  units: string;
  completionDate: string;
  elevator: string;
  parking: string;
  fullAddress: string;
  flatSizes: string[];
}

export const EMPTY_PROJECT: ProjectFormValues = {
  title: "",
  slug: "",
  location: "",
  status: "upcoming",
  featured: false,
  landArea: "",
  buildingHeight: "",
  floors: "",
  units: "",
  completionDate: "",
  elevator: "",
  parking: "",
  fullAddress: "",
  flatSizes: [],
};

interface Props {
  /** Absent for a new project. */
  projectId?: string;
  initial: ProjectFormValues;
  slugLocked: boolean;
  published?: boolean;
}

function toPayload(values: ProjectFormValues) {
  const units = values.units.trim();
  return {
    ...values,
    units: units === "" ? null : Number(units),
    flatSizes: values.flatSizes.filter((size) => size.trim() !== ""),
  };
}

export function ProjectForm({ projectId, initial, slugLocked, published = false }: Props) {
  const router = useRouter();
  const { toast } = useToast();
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, startSaving] = useTransition();
  // New projects only: files chosen here upload once the draft exists.
  const [media, setMedia] = useState<PendingMedia>(NO_PENDING_MEDIA);
  const [uploading, setUploading] = useState<{ label: string; fraction: number } | null>(null);

  const set = <K extends keyof ProjectFormValues>(key: K, value: ProjectFormValues[K]) =>
    setValues((current) => ({ ...current, [key]: value }));

  const slugPreview = values.slug.trim() || (projectId ? initial.slug : slugify(values.title));

  const dirty =
    JSON.stringify(values) !== JSON.stringify(initial) || media.photos.length > 0 || media.brochure !== null;

  function submit(event: FormEvent) {
    event.preventDefault();
    save(false);
  }

  function save(thenPublish: boolean) {
    const payload = toPayload(values);
    const check = projectInputSchema.safeParse(payload);
    if (!check.success) {
      setErrors(fieldErrorsFrom(check.error.issues));
      toast({ title: "Check the form", description: "Some fields need attention.", variant: "destructive" });
      return;
    }

    startSaving(async () => {
      const result = await callApi<{ id: string; slug: string }>(
        projectId ? `/api/admin/projects/${projectId}` : "/api/admin/projects",
        { method: projectId ? "PUT" : "POST", body: JSON.stringify(payload) },
      );
      if (isFailure(result)) {
        setErrors(result.fieldErrors ?? {});
        toast({ title: "Not saved", description: result.error, variant: "destructive" });
        return;
      }
      setErrors({});
      if (projectId && thenPublish) {
        const published = await callApi(`/api/admin/projects/${projectId}/publish`, { method: "POST" });
        if (isFailure(published)) {
          toast({ title: "Saved, but not published", description: published.error, variant: "destructive" });
          router.refresh();
          return;
        }
        toast({ title: "Published", description: "It’s live on the site." });
        router.refresh();
        return;
      }
      if (projectId) {
        toast({ title: "Saved", description: published ? "The public page updates within seconds." : undefined });
        setValues((current) => ({ ...current, slug: result.data.slug }));
        router.refresh();
        return;
      }
      const failed = await uploadPendingMedia(result.data.id, media, (label, fraction) => setUploading({ label, fraction }));
      setUploading(null);
      if (failed.length > 0) {
        toast({
          title: "Draft created, but some files didn't upload",
          description: `${failed.join(", ")}. Add them again on this page.`,
          variant: "destructive",
        });
      } else {
        toast({ title: "Draft created" });
      }
      router.push(`/admin/projects/${result.data.id}`);
    });
  }

  return (
    <form onSubmit={submit} className="space-y-6" noValidate>
      <Section title="Basics" description="Title, link and status shown on project cards">
        <Field label="Title" error={errors.title} required>
          {(id) => <Input id={id} value={values.title} onChange={(e) => set("title", e.target.value)} />}
        </Field>
        <Field
          label="URL"
          error={errors.slug}
          hint={
            slugLocked
              ? "Locked: this project has been published, and its link may already be shared."
              : projectId
                ? `shelterhousinglimited.com/projects/${slugPreview || "…"}`
                : "Made from the title. You can change it after creating the draft."
          }
        >
          {(id) =>
            projectId ? (
              <Input
                id={id}
                value={values.slug}
                placeholder={initial.slug}
                disabled={slugLocked}
                onChange={(e) => set("slug", e.target.value)}
              />
            ) : (
              // New project: the server makes the URL from the title, so it only shows here.
              <Input
                id={id}
                value={slugPreview}
                placeholder="generated from the title"
                readOnly
                className="bg-muted/50 text-muted-foreground focus-visible:ring-0"
              />
            )
          }
        </Field>
        <Field label="Location" error={errors.location} required>
          {(id) => <Input id={id} value={values.location} onChange={(e) => set("location", e.target.value)} />}
        </Field>
        <Field label="Status" error={errors.status}>
          {(id) => (
            <select
              id={id}
              className={cn(selectClass, "w-full")}
              value={values.status}
              onChange={(e) => set("status", e.target.value as ProjectStatusValue)}
            >
              {PROJECT_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {STATUS_LABELS[status]}
                </option>
              ))}
            </select>
          )}
        </Field>
        <label className="flex items-center gap-2 text-sm sm:col-span-2">
          <input
            type="checkbox"
            className="h-4 w-4 accent-primary"
            checked={values.featured}
            onChange={(e) => set("featured", e.target.checked)}
          />
          Featured (shown first on the home page)
        </label>
      </Section>

      <Section title="Details" description="Facts buyers compare">
        <TextField label="Land area" name="landArea" values={values} errors={errors} set={set} placeholder="e.g. 10 Katha" />
        <TextField label="Building height" name="buildingHeight" values={values} errors={errors} set={set} placeholder="e.g. G+14" />
        <TextField label="Floors" name="floors" values={values} errors={errors} set={set} />
        <Field label="Units" error={errors.units}>
          {(id) => (
            <Input id={id} inputMode="numeric" value={values.units} onChange={(e) => set("units", e.target.value)} />
          )}
        </Field>
        <TextField
          label="Completion"
          name="completionDate"
          values={values}
          errors={errors}
          set={set}
          placeholder="e.g. December 2027"
        />
        <Field label="Elevator" error={errors.elevator}>
          {(id) => (
            <>
              <Input id={id} list="elevator-options" value={values.elevator} onChange={(e) => set("elevator", e.target.value)} />
              <datalist id="elevator-options">
                {ELEVATOR_SUGGESTIONS.map((option) => (
                  <option key={option} value={option} />
                ))}
              </datalist>
            </>
          )}
        </Field>
        <Field label="Parking" error={errors.parking}>
          {(id) => (
            <>
              <Input id={id} list="parking-options" value={values.parking} onChange={(e) => set("parking", e.target.value)} />
              <datalist id="parking-options">
                {PARKING_SUGGESTIONS.map((option) => (
                  <option key={option} value={option} />
                ))}
              </datalist>
            </>
          )}
        </Field>
        <div className="sm:col-span-2">
          <TextField label="Full address" name="fullAddress" values={values} errors={errors} set={set} />
        </div>
      </Section>

      <Section title="Flat sizes" description="Sizes on offer, in the order they appear">
        <div className="sm:col-span-2">
          <FlatSizesEditor sizes={values.flatSizes} onChange={(sizes) => set("flatSizes", sizes)} error={errors.flatSizes} />
        </div>
      </Section>

      {!projectId && (
        <>
          <Section title="Photos" description="Uploaded when you create the draft">
            <div className="sm:col-span-2">
              <PendingPhotos photos={media.photos} onChange={(photos) => setMedia((m) => ({ ...m, photos }))} disabled={saving} />
            </div>
          </Section>
          <Section title="Brochure" description="Uploaded when you create the draft">
            <div className="sm:col-span-2">
              <PendingBrochure brochure={media.brochure} onChange={(brochure) => setMedia((m) => ({ ...m, brochure }))} disabled={saving} />
            </div>
          </Section>
        </>
      )}

      <div
        className={cn(
          cardClass,
          "sticky bottom-4 z-20 flex flex-wrap items-center justify-between gap-2 px-4 py-3 shadow-elegant",
        )}
      >
        <span role="status" className="text-muted-foreground">
          {uploading
            ? `${uploading.label}… ${Math.round(uploading.fraction * 100)}%`
            : dirty
              ? "Unsaved changes"
              : projectId
                ? "All changes saved"
                : ""}
        </span>
        <span className="flex flex-wrap gap-2">
          {projectId ? (
            <Button
              type="button"
              variant="secondary"
              className="h-11"
              disabled={saving || !dirty}
              onClick={() => {
                setValues(initial);
                setErrors({});
              }}
            >
              Discard
            </Button>
          ) : (
            <Button type="button" variant="secondary" className="h-11" asChild>
              <Link href="/admin/projects">Cancel</Link>
            </Button>
          )}
          <Button
            type="submit"
            className="h-11"
            variant={projectId && !published ? "secondary" : "default"}
            disabled={saving || (!!projectId && !dirty)}
          >
            {saving ? "Saving…" : !projectId ? "Create draft" : published ? "Save changes" : "Save draft"}
          </Button>
          {projectId && !published && (
            <Button type="button" className="h-11" disabled={saving} onClick={() => save(true)}>
              {dirty ? "Save and publish" : "Publish"}
            </Button>
          )}
        </span>
      </div>
    </form>
  );
}

function FlatSizesEditor({ sizes, onChange, error }: { sizes: string[]; onChange(sizes: string[]): void; error?: string }) {
  const update = (index: number, value: string) => onChange(sizes.map((size, i) => (i === index ? value : size)));
  const remove = (index: number) => onChange(sizes.filter((_, i) => i !== index));
  const move = (index: number, by: -1 | 1) => {
    const next = [...sizes];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    onChange(next);
  };

  return (
    <div className="space-y-2">
      {sizes.length === 0 && <p className="text-sm text-muted-foreground">No flat sizes yet.</p>}
      {sizes.map((size, index) => (
        <div key={index} className="flex items-center gap-2">
          <label htmlFor={`flat-size-${index}`} className="sr-only">
            Flat size {index + 1}
          </label>
          <Input
            id={`flat-size-${index}`}
            value={size}
            placeholder="e.g. 1,450 sq ft"
            onChange={(e) => update(index, e.target.value)}
            className="max-w-xs"
          />
          <Button type="button" size="icon" variant="secondary" className="h-8 w-8" disabled={index === 0} onClick={() => move(index, -1)} aria-label="Move up">
            <ArrowUp />
          </Button>
          <Button
            type="button"
            size="icon"
            variant="secondary"
            className="h-8 w-8"
            disabled={index === sizes.length - 1}
            onClick={() => move(index, 1)}
            aria-label="Move down"
          >
            <ArrowDown />
          </Button>
          <Button type="button" size="icon" variant="secondary" className="h-8 w-8" onClick={() => remove(index)} aria-label="Remove">
            <X />
          </Button>
        </div>
      ))}
      <Button type="button" variant="secondary" size="sm" onClick={() => onChange([...sizes, ""])}>
        <Plus /> Add a flat size
      </Button>
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}

function Section({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <fieldset className={cn(cardClass, "flex min-w-0 flex-wrap gap-5 p-6")}>
      <legend className="sr-only">{title}</legend>
      <div className="flex-[1_1_220px]">
        <h2 className="font-display text-lg font-semibold">{title}</h2>
        {description && <p className="mt-1 text-muted-foreground">{description}</p>}
      </div>
      <div className="grid min-w-0 flex-[3_1_520px] content-start gap-4 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

function Field({
  label,
  error,
  hint,
  required,
  children,
}: {
  label: string;
  error?: string;
  hint?: string;
  required?: boolean;
  children: (id: string) => ReactNode;
}) {
  const id = `field-${label.toLowerCase().replace(/\W+/g, "-")}`;
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="text-xs font-medium text-muted-foreground">
        {label}
        {required && <span className="text-destructive"> *</span>}
      </label>
      {children(id)}
      {hint && !error && <p className="text-xs text-muted-foreground">{hint}</p>}
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}

type TextKey = "landArea" | "buildingHeight" | "floors" | "completionDate" | "fullAddress";

function TextField({
  label,
  name,
  values,
  errors,
  set,
  placeholder,
}: {
  label: string;
  name: TextKey;
  values: ProjectFormValues;
  errors: Record<string, string>;
  set: (key: TextKey, value: string) => void;
  placeholder?: string;
}) {
  return (
    <Field label={label} error={errors[name]}>
      {(id) => <Input id={id} value={values[name]} placeholder={placeholder} onChange={(e) => set(name, e.target.value)} />}
    </Field>
  );
}
