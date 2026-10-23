import { AuthProvider } from "../context/AuthContext.jsx";
import { CartProvider } from "../context/CartContext.jsx";
import { LocationProvider } from "../context/LocationContext.jsx";

const AppProviders = ({ children }) => (
  <AuthProvider>
    <LocationProvider>
      <CartProvider>{children}</CartProvider>
    </LocationProvider>
  </AuthProvider>
);

export default AppProviders;
