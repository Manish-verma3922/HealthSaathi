import HomeHero from "../components/home/HomeHero";
import MedicineCategories from "../components/home/MedicineCategories";
import ServiceHighlights from "../components/home/ServiceHighlights";
import StationHandoverBanner from "../components/home/StationHandoverBanner";
import HowItWorks from "../components/home/HowItWorks";
import FeaturedDoctors from "../components/home/FeaturedDoctors";
import NearbyPharmacies from "../components/home/NearbyPharmacies";
import PatientStories from "../components/home/PatientStories";
import Navbar from "../components/Navbar";

const Home = () => (
  <>
    <Navbar />
    <main>
      <HomeHero />
      <MedicineCategories />
      <FeaturedDoctors />
      <NearbyPharmacies />
      <ServiceHighlights />
      <StationHandoverBanner />
      <PatientStories />
      <HowItWorks />
    </main>
  </>
);

export default Home;
