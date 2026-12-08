import Navbar from "@/components/Navbar";
import Hero from "@/components/Hero";
import FeaturedProjects from "@/components/FeaturedProjects";
import About from "@/components/About";
import WhyChooseUs from "@/components/WhyChooseUs";
import Testimonials from "@/components/Testimonials";
import Contact from "@/components/Contact";
import Footer from "@/components/Footer";
import FloatingContactWidget from "@/components/FloatingContactWidget";
import { getDb } from "@/server/db";
import { listPublishedProjects } from "@/server/services/projects";
import { toProjectView } from "@/lib/project-view";

// Reads the database on every request for now; cached, tag-revalidated
// rendering arrives with the per-project pages (#4).
export const dynamic = "force-dynamic";

export default async function HomePage() {
  const projects = (await listPublishedProjects({ db: getDb() })).map(toProjectView);

  return (
    <div className="min-h-screen">
      <Navbar />
      <Hero />
      <FeaturedProjects projects={projects} />
      <About />
      <WhyChooseUs />
      <Testimonials />
      <Contact />
      <Footer />
      <FloatingContactWidget />
    </div>
  );
}
