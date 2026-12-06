import HomeHero from "../components/home/HomeHero";
import MyHealthToday from "../components/home/MyHealthToday";
import FeatureMarquee from "../components/home/FeatureMarquee";
import ServiceHighlights from "../components/home/ServiceHighlights";
import CareNearYou from "../components/home/CareNearYou";
import Specialties from "../components/home/Specialties";
import FeaturedDoctors from "../components/home/FeaturedDoctors";
import HowItWorks from "../components/home/HowItWorks";
import MedicineCategories from "../components/home/MedicineCategories";
import NearbyPharmacies from "../components/home/NearbyPharmacies";
import OffersSection from "../components/home/OffersSection";
import StationHandoverBanner from "../components/home/StationHandoverBanner";
import PatientStories from "../components/home/PatientStories";
import Faq from "../components/home/Faq";
import PartnerCta from "../components/home/PartnerCta";
import HomeContact from "../components/home/HomeContact";
import Reveal from "../components/home/Reveal";
import AppDownloadSection from "../components/app/AppDownloadSection";
import Navbar from "../components/Navbar";

const Home = () => (
  <>
    <Navbar />
    <main className="overflow-x-hidden">
      <HomeHero />
      <MyHealthToday />
      <FeatureMarquee />
      <ServiceHighlights />
      <CareNearYou />
      <Specialties />
      <Reveal><FeaturedDoctors /></Reveal>
      <HowItWorks />
      <Reveal><MedicineCategories /></Reveal>
      <Reveal><NearbyPharmacies /></Reveal>
      <OffersSection />
      <Reveal><StationHandoverBanner /></Reveal>
      <PatientStories />
      <AppDownloadSection />
      <Faq />
      <HomeContact />
      <PartnerCta />
    </main>
  </>
);

export default Home;
