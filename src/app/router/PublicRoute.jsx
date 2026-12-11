import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "@/features/auth/AuthContext.jsx";

// For pages only logged-out users should see (login). Signed-in users are sent
// back to where they came from, or to the default page.
export function PublicRoute({ children }) {
  const { isAuthenticated } = useAuth();
  const location = useLocation();
  if (isAuthenticated) {
    return <Navigate to={location.state?.from?.pathname || "/companies"} replace />;
  }
  return children;
}
