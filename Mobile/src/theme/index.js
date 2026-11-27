export { palette, colors, gradients, roleThemes } from "./colors";
export { fonts, fontAssets, textVariants } from "./typography";

export const radius = { sm: 10, md: 14, lg: 18, xl: 24, xxl: 32, full: 999 };

export const spacing = (units) => units * 4;

// Soft, indigo-tinted shadows like the site's `shadow-xl shadow-indigo-900/10`.
export const shadows = {
  sm: {
    shadowColor: "#1e1b4b",
    shadowOpacity: 0.06,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  md: {
    shadowColor: "#1e1b4b",
    shadowOpacity: 0.1,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
  lg: {
    shadowColor: "#312e81",
    shadowOpacity: 0.18,
    shadowRadius: 28,
    shadowOffset: { width: 0, height: 14 },
    elevation: 12,
  },
};

// The site's signature easing: cubic-bezier(0.22, 1, 0.36, 1).
export const motion = {
  spring: { damping: 18, stiffness: 220, mass: 0.8 },
  pressScale: 0.97,
};
