import Header from './components/Header';
import Hero from './components/Hero';
import FeaturedSequences from './components/FeaturedSequences';
import ProjectArchive from './components/ProjectArchive';
import RdSection from './components/RdSection';
import AboutSkills from './components/AboutSkills';
import Footer from './components/Footer';

export default function App() {
  return (
    <>
      <Header />
      <main id="main-content">
        <Hero />
        <FeaturedSequences />
        <ProjectArchive />
        <RdSection />
        <AboutSkills />
      </main>
      <Footer />
    </>
  );
}
