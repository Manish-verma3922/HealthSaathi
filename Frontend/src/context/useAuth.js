import { useContext } from "react";
import { AuthContext } from "./authStore";

export const useAuth = () => {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used within AuthProvider.");
  return value;
};
