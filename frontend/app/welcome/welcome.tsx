import { Layers, LayoutDashboard, LogIn, ShieldCheck, UserPlus, Zap } from "lucide-react";
import { ButtonLink } from "~/components/common";
import { useAuth } from "~/lib/auth";

const FEATURES = [
  {
    icon: Zap,
    title: "Fast & Modern",
    text: "Built with React, TypeScript, and Vite for optimal performance",
  },
  {
    icon: ShieldCheck,
    title: "Secure",
    text: "JWT authentication with refresh-token rotation and protected routes",
  },
  {
    icon: Layers,
    title: "Complete",
    text: "Full-stack template with frontend, backend, and database setup",
  },
];

export function Welcome() {
  const { status } = useAuth();

  return (
    <main className="flex flex-col items-center justify-center pt-24 pb-12 px-4">
      <h1 className="text-5xl md:text-7xl font-extrabold leading-tight tracking-tight text-gray-900 mb-6">
        webapp-template
      </h1>

      <p className="text-xl text-gray-600 mb-12 max-w-2xl text-center">
        A modern full-stack web application template with authentication, API integration, and a
        professional UI.
      </p>

      <div className="flex gap-4 min-h-12">
        {status === "authenticated" && (
          <ButtonLink to="/dashboard" size="lg">
            <LayoutDashboard className="h-5 w-5 mr-2" aria-hidden="true" />
            Go to Dashboard
          </ButtonLink>
        )}
        {status === "anonymous" && (
          <>
            <ButtonLink to="/login" size="lg">
              <LogIn className="h-5 w-5 mr-2" aria-hidden="true" />
              Sign in
            </ButtonLink>
            <ButtonLink to="/register" size="lg" variant="secondary">
              <UserPlus className="h-5 w-5 mr-2" aria-hidden="true" />
              Create account
            </ButtonLink>
          </>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mt-16 max-w-5xl w-full">
        {FEATURES.map((f) => (
          <div key={f.title} className="text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-xl bg-primary-50 text-primary-600">
              <f.icon className="h-7 w-7" aria-hidden="true" />
            </div>
            <h3 className="text-lg font-semibold mb-2">{f.title}</h3>
            <p className="text-gray-600">{f.text}</p>
          </div>
        ))}
      </div>
    </main>
  );
}
