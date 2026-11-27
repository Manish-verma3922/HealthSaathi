import { useCallback, useEffect, useState } from "react";
import { api } from "../../api/client";

// The signed-in patient's family members (empty for other roles or signed-out visitors).
export const useFamily = (token, enabled = true) => {
  const [members, setMembers] = useState([]);
  const [isLoading, setIsLoading] = useState(Boolean(token && enabled));

  const fetchMembers = useCallback((signal) =>
    api.get("/family", { token, signal })
      .then((result) => setMembers(result.members ?? []))
      .catch((error) => {
        if (error.name !== "AbortError") setMembers([]);
      })
      .finally(() => {
        if (!signal?.aborted) setIsLoading(false);
      }), [token]);

  useEffect(() => {
    if (!token || !enabled) return undefined;
    const controller = new AbortController();
    fetchMembers(controller.signal);
    return () => controller.abort();
  }, [token, enabled, fetchMembers]);

  return { members, isLoading, reload: fetchMembers };
};
