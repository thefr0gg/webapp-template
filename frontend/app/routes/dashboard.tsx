/**
 * Dashboard Page (Protected Route)
 */

import { Activity, Users, Zap } from "lucide-react";
import { useState } from "react";
import type { Route } from "./+types/dashboard";
import { useAuth } from "~/lib/auth";
import { useAuthRequired } from "~/lib/hooks";
import { Card, Loader, Button, Input, Alert } from "~/components/common";
import { ConfirmDialog } from "~/components/ui/confirm-dialog";
import { UserService } from "~/services/user.service";
import { formatError } from "~/lib/utils";

export function meta(_args: Route.MetaArgs) {
  return [
    { title: "Dashboard - webapp-template" },
    { name: "description", content: "Your dashboard" },
  ];
}

const PLACEHOLDER_STATS = [
  { label: "Total Users", icon: Users, value: "—", accent: "text-primary-600" },
  { label: "Active Sessions", icon: Activity, value: "—", accent: "text-primary-600" },
  { label: "API Calls", icon: Zap, value: "—", accent: "text-primary-600" },
];

export default function DashboardPage() {
  const { user, isChecking } = useAuthRequired();
  const { updateUser } = useAuth();

  // `null` until the user edits the field; until then show the saved email.
  const [draftEmail, setDraftEmail] = useState<string | null>(null);
  const email = draftEmail ?? user?.email ?? "";
  const [isSaving, setIsSaving] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  if (isChecking || !user) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader size="lg" />
      </div>
    );
  }

  const unchanged = email === user.email;

  // Submitting the form only asks for confirmation; the save happens on confirm.
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!unchanged) setConfirmOpen(true);
  };

  const handleConfirm = async () => {
    setIsSaving(true);
    setSaveMessage(null);
    setSaveError(null);
    try {
      updateUser(await UserService.updateUser(user.id, { email }));
      setDraftEmail(null);
      setSaveMessage("Profile updated.");
    } catch (error) {
      setSaveError(formatError(error));
    } finally {
      setIsSaving(false);
      setConfirmOpen(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto py-12 px-4 sm:px-6 lg:px-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-gray-600 mt-1">
          Welcome back, <span className="font-medium">{user.email}</span>
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        {PLACEHOLDER_STATS.map((stat) => (
          <Card key={stat.label}>
            <h3 className="flex items-center gap-2 text-sm font-medium text-gray-500 mb-2">
              <stat.icon className={`h-4 w-4 ${stat.accent}`} aria-hidden="true" />
              {stat.label}
            </h3>
            <p className={`text-3xl font-bold ${stat.accent}`}>{stat.value}</p>
            <p className="text-xs text-gray-500 mt-1">Demo placeholder</p>
          </Card>
        ))}
      </div>

      <Card>
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Account</h2>

        {saveMessage && (
          <Alert type="success" className="mb-4">
            {saveMessage}
          </Alert>
        )}
        {saveError && (
          <Alert type="error" className="mb-4">
            {saveError}
          </Alert>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3 sm:items-end">
          <div className="flex-1">
            <Input
              label="Email"
              type="email"
              value={email}
              onChange={(e) => setDraftEmail(e.target.value)}
              required
            />
          </div>
          <Button type="submit" disabled={unchanged}>
            Save
          </Button>
        </form>
      </Card>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Change your email?"
        description={
          <>
            You&apos;ll sign in with <span className="font-medium text-gray-900">{email}</span> from
            now on.
          </>
        }
        confirmLabel="Change email"
        onConfirm={handleConfirm}
        isLoading={isSaving}
      />
    </div>
  );
}
