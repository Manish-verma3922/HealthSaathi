import { useContext } from "react";
import { LocationContext } from "./locationStore";

export const useLocation = () => {
  const value = useContext(LocationContext);
  if (!value) throw new Error("useLocation must be used within LocationProvider.");
  return value;
};
