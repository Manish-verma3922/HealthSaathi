import { useState } from "react";
import {
  Menu,
  X,
  ChevronDown,
  User,
  CalendarDays,
  ShoppingBag,
  LogOut,
  HeartPulse,
  Bot,
  Info,
  MapPin,
  Navigation,
  Store,
  Bike,
  Pill,
  ShieldCheck,
} from "lucide-react";
import { Link, NavLink } from "react-router-dom";
import { useCart } from "../context/useCart.js";
import { useAuth } from "../context/useAuth.js";
import { useLocation } from "../context/useLocation.js";
import { avatarFor } from "../utils/profileImage.js";
import NotificationBell from "./NotificationBell.jsx";

const Navbar = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const { itemCount } = useCart();
  const { user, logout } = useAuth();
  const { location, locationError, isDetectingLocation, serviceStatus, openLocationPicker: showLocationPicker } = useLocation();
  const openLocationPicker = () => {
    setIsMenuOpen(false);
    showLocationPicker();
  };

  const role = user?.role?.toLowerCase() || "guest";

  // =====================================================
  // GET ROLE NAME
  // =====================================================

  const getRoleName = () => {
    switch (role) {
      case "doctor":
        return "Doctor";

      case "medical_store":
        return "Medical Store";

      case "delivery_boy":
        return "Delivery Partner";

      case "patient":
        return "Patient";

      case "admin":
        return "Admin";

      default:
        return "Guest";
    }
  };

  // =====================================================
  // PROFILE MENU
  // =====================================================

  const profileMenus = {
    patient: [
      { name: "My Profile", icon: User, href: "/profile" },
      { name: "My Appointments", icon: CalendarDays, href: "/my-appointments" },
      { name: "My Orders", icon: ShoppingBag, href: "/my-orders" },
      { name: "AI Assistant", icon: Bot, href: "/ai-assistant" },
    ],
    doctor: [
      { name: "Doctor Dashboard", icon: CalendarDays, href: "/doctor" },
      { name: "My Profile", icon: User, href: "/profile" },
    ],
    medical_store: [
      { name: "Store Orders", icon: Store, href: "/store/orders" },
      { name: "Inventory", icon: Pill, href: "/store/inventory" },
      { name: "My Profile", icon: User, href: "/profile" },
    ],
    delivery_boy: [
      { name: "Delivery Dashboard", icon: Bike, href: "/delivery" },
      { name: "My Profile", icon: User, href: "/profile" },
    ],
    admin: [
      { name: "Admin Panel", icon: ShieldCheck, href: "/admin" },
      { name: "My Profile", icon: User, href: "/profile" },
    ],
  };
  const getProfileMenu = () => profileMenus[role] ?? [{ name: "My Profile", icon: User, href: "/profile" }];

  const displayName = user?.fullName || "User";
  const avatarUrl = avatarFor(user);

  // =====================================================
  // GET CURRENT LOCATION
  // =====================================================

  // =====================================================
  // NAV LINK CLASS
  // Center → Both Side Underline Animation
  // =====================================================

  const navLinkClass =
    "relative inline-flex items-center gap-2 px-2 py-2.5 text-sm font-medium text-slate-600 transition-colors duration-300 hover:text-blue-600 " +
    "after:absolute after:left-1/2 after:bottom-0 after:h-[2px] after:w-full after:-translate-x-1/2 after:scale-x-0 after:origin-center after:rounded-full after:bg-blue-600 after:transition-transform after:duration-300 after:ease-out " +
    "hover:after:scale-x-100";

  // =====================================================
  // MOBILE NAV LINK CLASS
  // =====================================================

  const mobileNavLinkClass =
    "relative flex w-fit items-center gap-2 px-2 py-3 text-sm font-medium text-slate-700 transition-colors duration-300 hover:text-blue-600 " +
    "after:absolute after:left-1/2 after:bottom-1 after:h-[2px] after:w-full after:-translate-x-1/2 after:scale-x-0 after:origin-center after:rounded-full after:bg-blue-600 after:transition-transform after:duration-300 after:ease-out " +
    "hover:after:scale-x-100";

  // =====================================================
  // RETURN
  // =====================================================

  return (
    <nav className="sticky top-0 z-50 w-full border-b border-slate-200 bg-white/95 shadow-sm backdrop-blur-md">
      {/* =================================================
          MAIN NAVBAR
      ================================================= */}

      <div className="mx-auto flex h-20 max-w-7xl items-center justify-around px-4 sm:px-6 lg:px-8">
        {/* =================================================
            LOGO
        ================================================= */}

        <Link to="/" className="flex shrink-0 items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
            <HeartPulse size={23} strokeWidth={2.5} />
          </div>

          <div className="leading-none">
            <h1 className="text-lg font-bold tracking-tight text-slate-900">
              Health<span className="text-blue-600">Saathi</span>
            </h1>

            <p className="mt-1 text-[9px] font-medium uppercase tracking-[0.18em] text-slate-400">
              Your Health Partner
            </p>
          </div>
        </Link>

        {/* =================================================
            LOCATION - DESKTOP
        ================================================= */}

        <button
          onClick={openLocationPicker}
          disabled={isDetectingLocation}
          className="hidden max-w-57.5 items-center gap-2 rounded-xl px-3 py-2 text-left transition-all duration-200 hover:bg-slate-50 lg:flex"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
            <MapPin size={18} />
          </div>

          <div className="min-w-0">
            <p className="text-[11px] font-medium text-slate-500">
              Deliver to
              {serviceStatus === "unavailable" && (
                <span className="ml-1 font-semibold text-red-600">· Not serviceable</span>
              )}
            </p>

            <p className="truncate text-sm font-semibold text-slate-800">
              {isDetectingLocation ? "Detecting location..." : location?.address || "Select your location"}
            </p>
          </div>

          <ChevronDown size={15} className="ml-auto shrink-0 text-slate-400" />
        </button>
        {locationError && (
          <span role="status" className="sr-only">{locationError}</span>
        )}

        {/* =================================================
            DESKTOP NAVIGATION
        ================================================= */}

        <div className=" hidden items-center gap-6 lg:flex">
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              `${navLinkClass} ${isActive ? "text-blue-700 after:scale-x-100" : ""}`
            }
          >
            Home
          </NavLink>

          <NavLink
            to="/doctors"
            className={({ isActive }) =>
              `${navLinkClass} ${isActive ? "text-blue-700 after:scale-x-100" : ""}`
            }
          >
            Doctors
          </NavLink>

          <NavLink
            to="/medicines"
            className={({ isActive }) =>
              `${navLinkClass} ${isActive ? "text-blue-700 after:scale-x-100" : ""}`
            }
          >
            Medicines
          </NavLink>

          <NavLink
            to="/ai-assistant"
            className={({ isActive }) =>
              `${navLinkClass} ${isActive ? "text-blue-700 after:scale-x-100" : ""}`
            }
          >
            <Bot size={16} />
            AI Assistant
          </NavLink>

          <NavLink
            to="/about"
            className={({ isActive }) =>
              `${navLinkClass} ${isActive ? "text-blue-700 after:scale-x-100" : ""}`
            }
          >
            <Info size={16} />
            About
          </NavLink>
        </div>

        {/* =================================================
            RIGHT SIDE
        ================================================= */}

        <div className="hidden items-center gap-4 lg:flex">
          <NavLink
            to="/cart"
            aria-label={`Shopping cart, ${itemCount} ${
              itemCount === 1 ? "item" : "items"
            }`}
            className={({ isActive }) =>
              `relative flex h-10 w-10 items-center justify-center rounded-xl transition hover:bg-blue-50 ${
                isActive ? "bg-blue-50 text-blue-800" : "text-slate-600"
              }`
            }
          >
            <ShoppingBag size={20} />
            {itemCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-blue-700 px-1 text-[10px] font-bold text-white">
                {itemCount > 99 ? "99+" : itemCount}
              </span>
            )}
          </NavLink>

          <NotificationBell />

          {/* =================================================
              PROFILE
          ================================================= */}

          {user ? (
            <div className="relative">
              <button
                onClick={() => setIsProfileOpen(!isProfileOpen)}
                className="flex items-center gap-3 rounded-xl px-2 py-1.5 transition-all duration-200 hover:bg-slate-50"
              >
                <img
                  src={avatarUrl}
                  alt={displayName}
                  className="h-10 w-10 rounded-full border-2 border-slate-200 object-cover"
                />

                <div className="hidden text-left xl:block">
                  <p className="max-w-32 truncate text-sm font-semibold text-slate-800">
                    {displayName}
                  </p>

                  <p className="text-xs text-slate-500">{getRoleName()}</p>
                </div>

                <ChevronDown
                  size={16}
                  className={`text-slate-400 transition-transform duration-200 ${
                    isProfileOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {/* PROFILE DROPDOWN */}

              {isProfileOpen && (
                <div className="absolute right-0 top-14 w-64 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
                  {/* Header */}

                  <div className="border-b border-slate-100 bg-slate-50 px-4 py-4">
                    <div className="flex items-center gap-3">
                      <img
                        src={avatarUrl}
                        alt={displayName}
                        className="h-11 w-11 rounded-full object-cover"
                      />

                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {displayName}
                        </p>

                        <p className="text-xs text-slate-500">
                          {getRoleName()}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Menu */}

                  <div className="p-2">
                    {getProfileMenu().map((item) => {
                      const Icon = item.icon;

                      return (
                        <Link
                          key={item.name}
                          to={item.href}
                          onClick={() => setIsProfileOpen(false)}
                          className="mb-1 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 transition-all duration-200 hover:bg-blue-50 hover:text-blue-600"
                        >
                          <Icon size={17} />
                          {item.name}
                        </Link>
                      );
                    })}

                    {/* Logout */}

                    <button
                      onClick={() => {
                        setIsProfileOpen(false);
                        logout();
                      }}
                      className="mt-2 flex w-full items-center gap-3 rounded-xl border-t border-slate-100 px-3 py-3 text-sm font-medium text-red-500 transition-all duration-200 hover:bg-red-50"
                    >
                      <LogOut size={17} />
                      Logout
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* =================================================
               GUEST
            ================================================= */

            <Link
              to="/login"
              className="flex h-10 items-center justify-center rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white shadow-sm transition-all duration-300 hover:bg-blue-700 hover:shadow-md active:translate-y-0"
            >
              Login
            </Link>
          )}
        </div>

        {/* =================================================
            MOBILE BUTTONS
        ================================================= */}

        <div className="flex items-center gap-2 lg:hidden">
          <NavLink
            to="/cart"
            aria-label={`Shopping cart, ${itemCount} ${
              itemCount === 1 ? "item" : "items"
            }`}
            className={({ isActive }) =>
              `relative flex h-10 w-10 items-center justify-center rounded-xl transition hover:bg-blue-50 ${
                isActive ? "bg-blue-50 text-blue-800" : "text-slate-600"
              }`
            }
          >
            <ShoppingBag size={19} />
            {itemCount > 0 && (
              <span className="absolute right-0 top-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-blue-700 px-1 text-[9px] font-bold text-white">
                {itemCount > 99 ? "99+" : itemCount}
              </span>
            )}
          </NavLink>

          {/* Mobile Location */}

          <button
            onClick={openLocationPicker}
            disabled={isDetectingLocation}
            className="flex h-10 w-10 items-center justify-center rounded-xl text-blue-600 transition-all duration-200 hover:bg-blue-50"
            aria-label="Choose location"
          >
            <Navigation size={20} />
          </button>

          <NotificationBell />

          {/* Menu */}

          <button
            onClick={() => setIsMenuOpen(!isMenuOpen)}
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-700 transition-all duration-200 hover:bg-slate-100"
            aria-label="Toggle menu"
          >
            {isMenuOpen ? <X size={23} /> : <Menu size={23} />}
          </button>
        </div>
      </div>

      {/* =================================================
          LOCATION ERROR
      ================================================= */}

      {locationError && (
        <div className="border-t border-red-100 bg-red-50 px-4 py-2 text-center text-xs font-medium text-red-600">
          {locationError}
        </div>
      )}

      {/* =================================================
          MOBILE MENU
      ================================================= */}

      {isMenuOpen && (
        <div className="border-t border-slate-100 bg-white px-4 pb-5 pt-4 shadow-sm lg:hidden">
          {/* Mobile Location Card */}

          <button
            onClick={openLocationPicker}
            className="mb-3 flex w-full items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-left"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-100 text-blue-600">
              <MapPin size={19} />
            </div>

            <div className="min-w-0">
              <p className="text-[11px] font-medium text-slate-500">
                Deliver to
              </p>

              <p className="truncate text-sm font-semibold text-slate-800">
                {isDetectingLocation ? "Detecting location..." : location?.address || "Select your location"}
              </p>
            </div>

            <ChevronDown size={16} className="ml-auto text-slate-400" />
          </button>

          {/* Main Navigation */}

          <div className="flex flex-col gap-1">
            <NavLink
              to="/"
              end
              onClick={() => setIsMenuOpen(false)}
              className={({ isActive }) =>
                `${mobileNavLinkClass} ${isActive ? "rounded-lg bg-blue-50 font-semibold text-blue-800" : ""}`
              }
            >
              Home
            </NavLink>

            <NavLink
              to="/doctors"
              onClick={() => setIsMenuOpen(false)}
              className={({ isActive }) =>
                `${mobileNavLinkClass} ${isActive ? "rounded-lg bg-blue-50 font-semibold text-blue-800" : ""}`
              }
            >
              Doctors
            </NavLink>

            <NavLink
              to="/medicines"
              onClick={() => setIsMenuOpen(false)}
              className={({ isActive }) =>
                `${mobileNavLinkClass} ${isActive ? "rounded-lg bg-blue-50 font-semibold text-blue-800" : ""}`
              }
            >
              Medicines
            </NavLink>

            <NavLink
              to="/ai-assistant"
              onClick={() => setIsMenuOpen(false)}
              className={({ isActive }) =>
                `${mobileNavLinkClass} ${isActive ? "rounded-lg bg-blue-50 font-semibold text-blue-800" : ""}`
              }
            >
              <Bot size={17} />
              AI Assistant
            </NavLink>

            <NavLink
              to="/about"
              onClick={() => setIsMenuOpen(false)}
              className={({ isActive }) =>
                `${mobileNavLinkClass} ${isActive ? "rounded-lg bg-blue-50 font-semibold text-blue-800" : ""}`
              }
            >
              <Info size={17} />
              About
            </NavLink>
          </div>

          {/* =================================================
              MOBILE USER
          ================================================= */}

          {user ? (
            <div className="mt-4 border-t border-slate-100 pt-4">
              {/* User Info */}

              <div className="mb-3 flex items-center gap-3 rounded-xl bg-slate-50 p-3">
                <img
                  src={avatarUrl}
                  alt={displayName}
                  className="h-11 w-11 rounded-full object-cover"
                />

                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900">
                    {displayName}
                  </p>

                  <p className="text-xs text-slate-500">{getRoleName()}</p>
                </div>
              </div>

              {/* Profile Menu */}

              <div className="flex flex-col gap-1">
                {getProfileMenu().map((item) => {
                  const Icon = item.icon;

                  return (
                    <Link
                      key={item.name}
                      to={item.href}
                      onClick={() => setIsMenuOpen(false)}
                      className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium text-slate-600 transition-all duration-200 hover:bg-blue-50 hover:text-blue-600"
                    >
                      <Icon size={17} />
                      {item.name}
                    </Link>
                  );
                })}
              </div>

              {/* Logout */}

              <button
                onClick={() => {
                  setIsMenuOpen(false);
                  logout();
                }}
                className="mt-3 flex w-full items-center gap-3 rounded-xl border-t border-slate-100 px-4 py-3 text-sm font-medium text-red-500 transition-all duration-200 hover:bg-red-50"
              >
                <LogOut size={17} />
                Logout
              </button>
            </div>
          ) : (
            /* =================================================
               MOBILE GUEST
            ================================================= */

            <div className="mt-4 border-t border-slate-100 pt-4">
              <Link
                to="/login"
                onClick={() => setIsMenuOpen(false)}
                className="block w-full rounded-xl bg-blue-600 py-3 text-center text-sm font-semibold text-white shadow-sm transition-all duration-300 hover:bg-blue-700 hover:shadow-md active:scale-[0.98]"
              >
                Login
              </Link>
            </div>
          )}
        </div>
      )}
    </nav>
  );
};

export default Navbar;
