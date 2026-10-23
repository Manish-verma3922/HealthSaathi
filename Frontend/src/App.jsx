import { Suspense, lazy } from "react";
import { Routes, Route } from "react-router-dom";
import Home from "./Pages/Home.jsx";
import SiteFooter from "./components/home/SiteFooter.jsx";
import ErrorBoundary from "./components/ErrorBoundary.jsx";
import { CartProvider } from "./context/CartContext.jsx";
import { AuthProvider } from "./context/AuthContext.jsx";
import { LocationProvider } from "./context/LocationContext.jsx";

// Pages other than Home load on demand to keep the first download small.
const Login = lazy(() => import("./Pages/Login.jsx"));
const Register = lazy(() => import("./Pages/Register.jsx"));
const Doctors = lazy(() => import("./Pages/Doctors.jsx"));
const Medicines = lazy(() => import("./Pages/Medicines.jsx"));
const MedicineDetails = lazy(() => import("./Pages/MedicineDetails.jsx"));
const Cart = lazy(() => import("./Pages/Cart.jsx"));
const AIAssistant = lazy(() => import("./Pages/AIAssistant.jsx"));
const About = lazy(() => import("./Pages/About.jsx"));
const Profile = lazy(() => import("./Pages/Profile.jsx"));
const MyOrders = lazy(() => import("./Pages/MyOrders.jsx"));
const MyAppointments = lazy(() => import("./Pages/MyAppointments.jsx"));
const TrackOrder = lazy(() => import("./Pages/TrackOrder.jsx"));
const StoreOrders = lazy(() => import("./Pages/StoreOrders.jsx"));
const StoreInventory = lazy(() => import("./Pages/StoreInventory.jsx"));
const DeliveryDashboard = lazy(() => import("./Pages/DeliveryDashboard.jsx"));
const AdminPanel = lazy(() => import("./Pages/AdminPanel.jsx"));
const DoctorDashboard = lazy(() => import("./Pages/DoctorDashboard.jsx"));
const ForgotPassword = lazy(() => import("./Pages/ForgotPassword.jsx"));
const ResetPassword = lazy(() => import("./Pages/ResetPassword.jsx"));
const Privacy = lazy(() => import("./Pages/Privacy.jsx"));
const Terms = lazy(() => import("./Pages/Terms.jsx"));
const NotFound = lazy(() => import("./Pages/NotFound.jsx"));

const PageLoading = () => (
  <main role="status" className="flex min-h-[70vh] items-center justify-center text-slate-600">
    Loading...
  </main>
);

const App = () => (
  <ErrorBoundary>
    <AuthProvider>
      <LocationProvider>
        <CartProvider>
          <Suspense fallback={<PageLoading />}>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
                <Route path="/forgot-password" element={<ForgotPassword />} />
                <Route path="/reset-password" element={<ResetPassword />} />
              <Route path="/doctors" element={<Doctors />} />
              <Route path="/medicines" element={<Medicines />} />
              <Route path="/medicines/:medicineId" element={<MedicineDetails />} />
              <Route path="/cart" element={<Cart />} />
              <Route path="/ai-assistant" element={<AIAssistant />} />
              <Route path="/about" element={<About />} />
                <Route path="/privacy" element={<Privacy />} />
                <Route path="/terms" element={<Terms />} />
              <Route path="/profile" element={<Profile />} />
              <Route path="/my-orders" element={<MyOrders />} />
                <Route path="/my-orders/:orderId/track" element={<TrackOrder />} />
                <Route path="/store/orders" element={<StoreOrders />} />
                <Route path="/store/inventory" element={<StoreInventory />} />
                <Route path="/delivery" element={<DeliveryDashboard />} />
                <Route path="/admin" element={<AdminPanel />} />
                <Route path="/doctor" element={<DoctorDashboard />} />
              <Route path="/my-appointments" element={<MyAppointments />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
          <SiteFooter />
        </CartProvider>
      </LocationProvider>
    </AuthProvider>
  </ErrorBoundary>
);

export default App;
