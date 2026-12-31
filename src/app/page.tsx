import { Hero } from "@/components/hero/Hero";
import { About } from "@/components/sections/About";
import { Achievements } from "@/components/sections/Achievements";
import { Contact } from "@/components/sections/Contact";
import { Experience } from "@/components/sections/Experience";
import { GitHub } from "@/components/sections/GitHub";
import { Hackathons } from "@/components/sections/Hackathons";
import { Opening } from "@/components/game/Opening";
import { HighTide } from "@/components/sections/HighTide";
import { Projects } from "@/components/sections/Projects";
import { Resume } from "@/components/sections/Resume";
import { Skills } from "@/components/sections/Skills";
import { Living } from "@/components/living/Living";
import { Nav } from "@/components/ui/Nav";
import { Room } from "@/components/ui/Room";

export default function Home() {
  return (
    <>
      <Nav />
      <Living />
      <main id="main" className="relative z-10">
        <Hero />
        <Opening />
        <About />
        <Projects />
        <Skills />
        <Hackathons />
        <Achievements />
        <Experience />
        <HighTide />
        <GitHub />
        <Resume />
        <Contact />
      </main>
      <Room />
    </>
  );
}
