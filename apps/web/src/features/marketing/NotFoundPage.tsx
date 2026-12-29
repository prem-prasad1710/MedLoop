import { Link } from "react-router-dom";
import { ArrowLeft, Compass } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LogoMark } from "@/components/ui/logo";

export function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-6 text-center">
      <LogoMark className="size-12" />
      <p className="mt-6 text-xs font-semibold uppercase tracking-[0.14em] text-primary">404</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">This page has moved on</h1>
      <p className="mt-3 max-w-md text-sm leading-relaxed text-muted-foreground">
        The page you were looking for doesn't exist or has been relocated. Your medicines are safe — let's get you back on track.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Button asChild>
          <Link to="/">
            <ArrowLeft /> Back to home
          </Link>
        </Button>
        <Button asChild variant="outline">
          <Link to="/app">
            <Compass /> Open the app
          </Link>
        </Button>
      </div>
    </div>
  );
}
