import Link from "next/link";
import { Compass } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-ink-50 px-6 text-center">
      <Logo />
      <span className="mt-10 flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-ink-400 shadow-soft">
        <Compass className="h-6 w-6" />
      </span>
      <h1 className="mt-4 font-display text-2xl font-extrabold text-ink-950">Page not found</h1>
      <p className="mt-1 max-w-sm text-sm text-ink-500">
        The page you are looking for has moved or never existed. Head back to your dashboard.
      </p>
      <div className="mt-6 flex gap-2">
        <Button asChild><Link href="/">Home</Link></Button>
        <Button asChild variant="outline"><Link href="/login">Sign in</Link></Button>
      </div>
    </div>
  );
}
