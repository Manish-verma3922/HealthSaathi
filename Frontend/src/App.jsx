import { Suspense, lazy, useEffect } from "react";
import { Routes, Route, useLocation } from "react-router-dom";
import Home from "./Pages/Home.jsx";
import SiteFooter from "./components/home/SiteFooter.jsx";
import ErrorBoundary from "./components/ErrorBoundary.jsx";
import DialogHost from "./components/ui/DialogHost.jsx";
import { CartProvider } from "./context/CartContext.jsx";
import { AuthProvider } from "./context/AuthContext.jsx";
import { LocationProvider } from "./context/LocationContext.jsx";
import { DEFAULT_TITLE, SITE_NAME, descriptionForPath, setMetaDescription, titleForPath } from "./hooks/useDocumentTitle";

// Pages other than Home load on demand to keep the first download small.
const Login = lazy(() => import("./Pages/Login.jsx"));
const Reminders = lazy(() => import("./Pages/Reminders.jsx"));
const Vitals = lazy(() => import("./Pages/Vitals.jsx"));
const Vaccinations = lazy(() => import("./Pages/Vaccinations.jsx"));
const WalletPage = lazy(() => import("./Pages/Wallet.jsx"));
const RxRequests = lazy(() => import("./Pages/RxRequests.jsx"));
const HomeCare = lazy(() => import("./Pages/HomeCare.jsx"));
const HomeCarePartner = lazy(() => import("./Pages/HomeCarePartner.jsx"));
const Blood = lazy(() => import("./Pages/Blood.jsx"));
const CarePlans = lazy(() => import("./Pages/CarePlans.jsx"));
const AyushmanHospitals = lazy(() => import("./Pages/AyushmanHospitals.jsx"));
const Register = lazy(() => import("./Pages/Register.jsx"));
const Doctors = lazy(() => import("./Pages/Doctors.jsx"));
const Medicines = lazy(() => import("./Pages/Medicines.jsx"));
const MedicineDetails = lazy(() => import("./Pages/MedicineDetails.jsx"));
const LabTests = lazy(() => import("./Pages/LabTests.jsx"));
const LabTestDetails = lazy(() => import("./Pages/LabTestDetails.jsx"));
const Ambulance = lazy(() => import("./Pages/Ambulance.jsx"));
const LabBook = lazy(() => import("./Pages/LabBook.jsx"));
const MyLabBookings = lazy(() => import("./Pages/MyLabBookings.jsx"));
const LabDashboard = lazy(() => import("./Pages/LabDashboard.jsx"));
const AmbulanceTrip = lazy(() => import("./Pages/AmbulanceTrip.jsx"));
const SharedAmbulanceTrack = lazy(() => import("./Pages/SharedAmbulanceTrack.jsx"));
const AmbulancePartner = lazy(() => import("./Pages/AmbulancePartner.jsx"));
const Cart = lazy(() => import("./Pages/Cart.jsx"));
const AIAssistant = lazy(() => import("./Pages/AIAssistant.jsx"));
const About = lazy(() => import("./Pages/About.jsx"));
const GetApp = lazy(() => import("./Pages/GetApp.jsx"));
const Profile = lazy(() => import("./Pages/Profile.jsx"));
const MyOrders = lazy(() => import("./Pages/MyOrders.jsx"));
const MyAppointments = lazy(() => import("./Pages/MyAppointments.jsx"));
const TrackOrder = lazy(() => import("./Pages/TrackOrder.jsx"));
const StoreOrders = lazy(() => import("./Pages/StoreOrders.jsx"));
const StoreInventory = lazy(() => import("./Pages/StoreInventory.jsx"));
const DeliveryDashboard = lazy(() => import("./Pages/DeliveryDashboard.jsx"));
const AdminPanel = lazy(() => import("./Pages/AdminPanel.jsx"));
const AdminLogin = lazy(() => import("./Pages/AdminLogin.jsx"));
const DoctorDashboard = lazy(() => import("./Pages/DoctorDashboard.jsx"));
const ForgotPassword = lazy(() => import("./Pages/ForgotPassword.jsx"));
const ResetPassword = lazy(() => import("./Pages/ResetPassword.jsx"));
const Privacy = lazy(() => import("./Pages/Privacy.jsx"));
const Terms = lazy(() => import("./Pages/Terms.jsx"));
const NotFound = lazy(() => import("./Pages/NotFound.jsx"));
const Consultation = lazy(() => import("./Pages/Consultation.jsx"));
const PrescriptionOrder = lazy(() => import("./Pages/PrescriptionOrder.jsx"));
const Family = lazy(() => import("./Pages/Family.jsx"));
const HealthRecords = lazy(() => import("./Pages/HealthRecords.jsx"));
const Earnings = lazy(() => import("./Pages/Earnings.jsx"));
const Checkout = lazy(() => import("./Pages/Checkout.jsx"));
const DoctorProfile = lazy(() => import("./Pages/DoctorProfile.jsx"));
const Contact = lazy(() => import("./Pages/Contact.jsx"));
const HelpCenter = lazy(() => import("./Pages/HelpCenter.jsx"));
const RefundPolicy = lazy(() => import("./Pages/RefundPolicy.jsx"));
const ShippingPolicy = lazy(() => import("./Pages/ShippingPolicy.jsx"));
const Partners = lazy(() => import("./Pages/Partners.jsx"));
const Notifications = lazy(() => import("./Pages/Notifications.jsx"));

// The consultation room fills the screen like a chat app, so it has no site footer.
const Footer = () => (useLocation().pathname.startsWith("/consultation/") ? null : <SiteFooter />);

// Every page fades in when you open it; lists and cards inside animate too (see index.css).
// The home page has its own scroll animations, so it is left alone.
const PageTransition = ({ children }) => {
  const { pathname } = useLocation();
  // Browser tab title for the page (detail pages set their own from the loaded data).
  useEffect(() => {
    const title = titleForPath(pathname);
    if (title === null) document.title = DEFAULT_TITLE;
    else if (title) document.title = `${title} · ${SITE_NAME}`;
    setMetaDescription(descriptionForPath(pathname));
  }, [pathname]);
  if (pathname === "/") return children;
  return <div key={pathname} className="page-content animate-fade-in">{children}</div>;
};

const PageLoading = () => (
  <main role="status" className="flex min-h-[70vh] flex-col items-center justify-center gap-4 text-slate-600">
    <span className="h-12 w-12 animate-spin rounded-full border-4 border-indigo-100 border-t-indigo-600" aria-hidden="true" />
    Loading...
  </main>
);

const App = () => (
  <ErrorBoundary>
    <AuthProvider>
      <LocationProvider>
        <CartProvider>
          <Suspense fallback={<PageLoading />}>
            <PageTransition>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
                <Route path="/forgot-password" element={<ForgotPassword />} />
                <Route path="/reset-password" element={<ResetPassword />} />
              <Route path="/doctors" element={<Doctors />} />
              <Route path="/doctors/:doctorId" element={<DoctorProfile />} />
              <Route path="/medicines" element={<Medicines />} />
              <Route path="/medicines/:medicineId" element={<MedicineDetails />} />
              <Route path="/lab-tests" element={<LabTests />} />
              <Route path="/lab-tests/:testId" element={<LabTestDetails />} />
              <Route path="/lab-tests/:testId/book/:labId" element={<LabBook />} />
              <Route path="/lab-bookings" element={<MyLabBookings />} />
              <Route path="/lab-bookings/:bookingId" element={<MyLabBookings />} />
              <Route path="/lab/dashboard" element={<LabDashboard />} />
              <Route path="/ambulance" element={<Ambulance />} />
              <Route path="/ambulance/:bookingId" element={<AmbulanceTrip />} />
              <Route path="/track/ambulance/:token" element={<SharedAmbulanceTrack />} />
              <Route path="/ambulance-partner" element={<AmbulancePartner />} />
              <Route path="/cart" element={<Cart />} />
              <Route path="/checkout" element={<Checkout />} />
              <Route path="/contact" element={<Contact />} />
              <Route path="/help" element={<HelpCenter />} />
              <Route path="/refund-policy" element={<RefundPolicy />} />
              <Route path="/shipping-policy" element={<ShippingPolicy />} />
              <Route path="/partners" element={<Partners />} />
              <Route path="/notifications" element={<Notifications />} />
              <Route path="/ai-assistant" element={<AIAssistant />} />
              <Route path="/about" element={<About />} />
              <Route path="/app" element={<GetApp />} />
                <Route path="/privacy" element={<Privacy />} />
                <Route path="/terms" element={<Terms />} />
              <Route path="/profile" element={<Profile />} />
              <Route path="/my-orders" element={<MyOrders />} />
                <Route path="/my-orders/:orderId/track" element={<TrackOrder />} />
                <Route path="/store/orders" element={<StoreOrders />} />
                <Route path="/store/inventory" element={<StoreInventory />} />
                <Route path="/delivery" element={<DeliveryDashboard />} />
                <Route path="/admin" element={<AdminPanel />} />
                <Route path="/admin/login" element={<AdminLogin />} />
                <Route path="/doctor" element={<DoctorDashboard />} />
              <Route path="/my-appointments" element={<MyAppointments />} />
              <Route path="/consultation/:appointmentId" element={<Consultation />} />
              <Route path="/prescriptions/:appointmentId/order" element={<PrescriptionOrder />} />
              <Route path="/family" element={<Family />} />
              <Route path="/health-records" element={<HealthRecords />} />
              <Route path="/reminders" element={<Reminders />} />
              <Route path="/vitals" element={<Vitals />} />
              <Route path="/vaccinations" element={<Vaccinations />} />
              <Route path="/wallet" element={<WalletPage />} />
              <Route path="/rx-requests" element={<RxRequests />} />
              <Route path="/home-care" element={<HomeCare />} />
              <Route path="/home-care/partner" element={<HomeCarePartner />} />
              <Route path="/blood" element={<Blood />} />
              <Route path="/care-plans" element={<CarePlans />} />
              <Route path="/ayushman-hospitals" element={<AyushmanHospitals />} />
              <Route path="/earnings" element={<Earnings />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
            </PageTransition>
          </Suspense>
          <Footer />
          <DialogHost />
        </CartProvider>
      </LocationProvider>
    </AuthProvider>
  </ErrorBoundary>
);

export default App;
