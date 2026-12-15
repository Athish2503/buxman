import { useLocation } from "react-router-dom";
import { useEffect } from "react";
import { Bux } from "@/components/brand/Bux";

const NotFound = () => {
  const location = useLocation();

  useEffect(() => {
    console.error(
      "404 Error: User attempted to access non-existent route:",
      location.pathname
    );
  }, [location.pathname]);

  return (
    <div className="min-h-[100dvh] flex items-center justify-center bg-background text-foreground px-screen">
      <div className="text-center space-y-4">
        <Bux pose="empty" size={140} surface="surface" decorative className="mx-auto" />
        <h1 className="type-display font-mono text-primary">404</h1>
        <p className="type-body text-muted-foreground">Oops! Page not found</p>
        <a
          href="/"
          className="inline-flex items-center justify-center min-h-[48px] px-6 rounded-tile bg-primary text-primary-foreground type-label font-semibold active:scale-95 transition-transform"
        >
          Return to Home
        </a>
      </div>
    </div>
  );
};

export default NotFound;
