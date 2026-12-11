"use client";

import { useState, useEffect, useRef } from "react";
import { Quote } from "lucide-react";
import { cn } from "@/lib/utils";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

export interface TestimonialView {
  id: string;
  quote: string;
  author: string;
  role: string | null;
}

/** Published testimonials from the database, in display order. Renders nothing when there are none. */
const Testimonials = ({ testimonials }: { testimonials: TestimonialView[] }) => {
  const [selectedIndex, setActiveIndex] = useState(0);
  const activeIndex = testimonials.length ? selectedIndex % testimonials.length : 0;
  const sectionRef = useRef<HTMLDivElement>(null);
  const quoteRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (sectionRef.current && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      gsap.fromTo(
        sectionRef.current,
        { opacity: 0, y: 50 },
        {
          opacity: 1,
          y: 0,
          duration: 0.8,
          scrollTrigger: {
            trigger: sectionRef.current,
            start: "top 75%",
          },
        }
      );
    }
  }, []);

  useEffect(() => {
    // Fade animation when testimonial changes
    if (quoteRef.current) {
      gsap.fromTo(
        quoteRef.current,
        { opacity: 0, y: 20 },
        { opacity: 1, y: 0, duration: 0.5, ease: "power2.out" }
      );
    }

    // Auto-rotate testimonials
    if (testimonials.length < 2) return;
    const interval = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % testimonials.length);
    }, 6000);

    return () => clearInterval(interval);
  }, [activeIndex, testimonials.length]);

  if (testimonials.length === 0) return null;

  return (
    <section ref={sectionRef} className="py-12 sm:py-16 lg:py-20 xl:py-24 bg-muted">
      <div className="container mx-auto px-4 sm:px-6 lg:px-12">
        <div className="max-w-4xl mx-auto text-center">
          <div className="h-1 w-12 sm:w-16 bg-gold mx-auto mb-4 sm:mb-6" />
          <h2 className="text-primary mb-8 sm:mb-12 lg:mb-16">
            What Our Clients Say
          </h2>

          <div ref={quoteRef} className="relative">
            <Quote className="w-10 h-10 sm:w-12 sm:h-12 lg:w-16 lg:h-16 text-sage/20 absolute -top-4 sm:-top-6 lg:-top-8 left-1/2 -translate-x-1/2" />
            
            <blockquote className="text-lg sm:text-xl md:text-2xl lg:text-3xl text-primary font-medium mb-6 sm:mb-8 leading-relaxed italic pt-4 sm:pt-0">
              &quot;{testimonials[activeIndex].quote}&quot;
            </blockquote>

            <div className="space-y-2">
              <div className="text-lg font-semibold text-primary">
                {testimonials[activeIndex].author}
              </div>
              <div className="text-muted-foreground">
                {testimonials[activeIndex].role}
              </div>
            </div>
          </div>

          {/* Dots Navigation */}
          <div className="flex items-center justify-center gap-4 sm:gap-3 mt-8 sm:mt-10 lg:mt-12">
            {testimonials.length > 1 && testimonials.map((testimonial, index) => (
              <button
                key={testimonial.id}
                onClick={() => setActiveIndex(index)}
                className={cn(
                  "h-4 sm:h-3 rounded-full transition-all duration-300 touch-feedback",
                  index === activeIndex ? "bg-gold w-12 sm:w-10" : "bg-sage/30 w-4 sm:w-3"
                )}
                aria-label={`View testimonial ${index + 1}`}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default Testimonials;
