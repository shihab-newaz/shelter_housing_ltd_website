import Navbar from "@/components/Navbar";
import Hero from "@/components/Hero";
import FeaturedProjects from "@/components/FeaturedProjects";
import About from "@/components/About";
import WhyChooseUs from "@/components/WhyChooseUs";
import Testimonials from "@/components/Testimonials";
import Contact from "@/components/Contact";
import Footer from "@/components/Footer";
import FloatingContactWidget from "@/components/FloatingContactWidget";
import { getPublishedProjects } from "@/server/public-data";
import { toProjectView } from "@/lib/project-view";

// Rendered once and cached; refreshed when the `projects` tag is revalidated.
export default async function HomePage() {
  const projects = (await getPublishedProjects()).map(toProjectView);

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
