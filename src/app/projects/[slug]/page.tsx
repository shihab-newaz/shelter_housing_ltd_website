import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import FloatingContactWidget from "@/components/FloatingContactWidget";
import ProjectDetailsContent from "@/components/ProjectDetailsContent";
import ProjectGallery from "@/components/ProjectGallery";
import { mediaUrl } from "@/lib/media";
import { toProjectView } from "@/lib/project-view";
import { projectFilters } from "@/constants/projectFilters";
import { DEFAULT_OG_IMAGE, SITE_NAME, serializeJsonLd } from "@/lib/site";
import { projectDescription, projectJsonLd } from "@/lib/project-seo";
import { getPublishedProject, getPublishedProjects } from "@/server/public-data";

type Props = { params: Promise<{ slug: string }> };

// Pages for projects published after the build are rendered on first visit, then cached.
export const dynamicParams = true;

export async function generateStaticParams() {
  return (await getPublishedProjects()).map((project) => ({ slug: project.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const project = await getPublishedProject(slug);
  if (!project) return {};

  const title = `${project.title}, ${project.location} | ${SITE_NAME}`;
  const description = projectDescription(project);
  const cover = project.images[0];
  const images = [cover ? { url: mediaUrl(cover.key), alt: cover.alt || project.title } : { url: DEFAULT_OG_IMAGE, alt: SITE_NAME }];

  return {
    title,
    description,
    alternates: { canonical: `/projects/${project.slug}` },
    openGraph: { type: "website", url: `/projects/${project.slug}`, title, description, siteName: SITE_NAME, images },
    twitter: { card: "summary_large_image", title, description, images: images?.map((i) => i.url) },
  };
}

export default async function ProjectPage({ params }: Props) {
  const { slug } = await params;
  const project = await getPublishedProject(slug);
  if (!project) notFound();

  const view = toProjectView(project);
  const statusLabel = projectFilters.find((f) => f.value === view.status)?.label ?? view.status;
  const photos = project.images.map((image) => ({ src: mediaUrl(image.key), alt: image.alt || project.title }));

  return (
    <div className="min-h-screen">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(projectJsonLd(project, project.images.map((image) => mediaUrl(image.key)))),
        }}
      />
      <Navbar />
      <main className="bg-muted pt-28 pb-16 sm:pt-32">
        <div className="max-w-6xl mx-auto px-4">
          <Link
            href="/#projects"
            className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-primary transition-colors mb-6"
          >
            <ArrowLeft className="h-4 w-4" />
            All projects
          </Link>
          <p className="text-sm font-semibold uppercase tracking-wide text-secondary mb-2">{statusLabel}</p>
          <h1 className="text-3xl md:text-5xl font-bold text-primary mb-2">{project.title}</h1>
          <p className="text-muted-foreground text-lg mb-8">{project.location}</p>

          <ProjectGallery photos={photos.length > 0 ? photos : [{ src: view.image, alt: project.title }]} />

          <div className="mt-10 bg-white rounded-3xl shadow-card">
            <ProjectDetailsContent project={view} />
          </div>
        </div>
      </main>
      <Footer />
      <FloatingContactWidget />
    </div>
  );
}

