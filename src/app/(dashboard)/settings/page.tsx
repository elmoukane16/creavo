import { PageHeader } from "@/components/shared/page-header";
import { Tabs } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { StatusBadge } from "@/components/shared/status-badge";
import { Avatar } from "@/components/shared/avatar";
import { PushSettings } from "@/components/settings/push-settings";
import { supabaseEnabled } from "@/lib/supabase/env";
import { getCurrentUser, type UserProfile } from "@/lib/user";

export const metadata = { title: "Settings" };

function Section({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return (
    <Card className="max-w-3xl">
      <CardHeader><div><CardTitle>{title}</CardTitle><CardDescription>{description}</CardDescription></div></CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

const profile = (user: UserProfile) => (
  <Section title="Profile" description="Your personal details.">
    <div className="mb-6 flex items-center gap-4"><Avatar name={user.fullName} className="size-14 text-base" /><Button variant="outline" size="sm" disabled>Change photo</Button></div>
    <div className="grid gap-4 sm:grid-cols-2">
      <div><Label htmlFor="name">Full name</Label><Input id="name" defaultValue={user.fullName} /></div>
      <div><Label htmlFor="email">Email</Label><Input id="email" type="email" defaultValue={user.email} /></div>
      <div><Label htmlFor="lang">Language</Label><Select id="lang"><option>English</option><option>Français</option><option>العربية</option></Select></div>
      <div><Label htmlFor="tz">Timezone</Label><Select id="tz"><option>UTC+01:00 Casablanca</option><option>UTC+00:00 London</option><option>UTC-05:00 New York</option></Select></div>
    </div>
    <Button className="mt-6" disabled>Save changes</Button>
    <p className="mt-2 text-xs text-muted">Editing your profile is not available yet.</p>
  </Section>
);

const brand = (
  <Section title="Brand kit" description="Used by AI studios to keep generated content on brand.">
    <div className="grid gap-4 sm:grid-cols-2">
      <div><Label htmlFor="brand">Brand name</Label><Input id="brand" placeholder="Your brand" /></div>
      <div><Label htmlFor="voice">Brand voice</Label><Select id="voice"><option>Warm & grounded</option><option>Premium & minimal</option><option>Playful</option></Select></div>
    </div>
    <Button className="mt-6" disabled>Save brand kit</Button>
    <p className="mt-2 text-xs text-muted">Brand kits are not saved yet.</p>
  </Section>
);

const integrations = (
  <Section title="Integrations" description="Services are configured with server-side environment variables. Keys are never entered or shown in the browser.">
    <ul className="divide-y divide-line">
      {[
        { name: "Supabase", detail: "Auth & database", env: "NEXT_PUBLIC_SUPABASE_URL" },
        { name: "AI video provider", detail: "UGC & product video", env: "AI_VIDEO_PROVIDER_KEY" },
        { name: "AI image provider", detail: "Image generation", env: "AI_IMAGE_PROVIDER_KEY" },
        { name: "AI text provider", detail: "Copywriting", env: "AI_TEXT_PROVIDER_KEY" },
      ].map((i) => (
        <li key={i.name} className="flex items-center justify-between gap-4 py-3.5">
          <div><p className="text-sm font-medium">{i.name}</p><p className="text-xs text-muted">{i.detail} · <code>{i.env}</code></p></div>
          <StatusBadge status={i.name === "Supabase" && supabaseEnabled ? "Connected" : "Disconnected"} />
        </li>
      ))}
    </ul>
  </Section>
);

const notifications = (
  <div className="space-y-4">
  <Section title="New orders on this device" description="Free browser notifications.">
    <PushSettings />
  </Section>
  <Section title="Email" description="Email notifications are not sent yet, so these cannot be changed.">
    <ul className="divide-y divide-line">
      {[
        { l: "New orders", d: "When a customer places an order" },
        { l: "Generation complete", d: "When a video or image set is ready" },
        { l: "Low credits", d: "When you drop below 15% of your balance" },
        { l: "Product updates", d: "News and new features" },
      ].map((n) => (
        <li key={n.l} className="flex items-center justify-between gap-4 py-3.5">
          <div><p className="text-sm font-medium">{n.l}</p><p className="text-xs text-muted">{n.d}</p></div>
          <Switch disabled aria-label={n.l} />
        </li>
      ))}
    </ul>
  </Section>
  </div>
);

export default async function SettingsPage() {
  const user = await getCurrentUser();
  return (
    <>
      <PageHeader title="Settings" description="Manage your profile, brand kit, integrations and notifications." />
      <Tabs items={[
        { id: "profile", label: "Profile", content: profile(user) },
        { id: "brand", label: "Brand kit", content: brand },
        { id: "integrations", label: "Integrations", content: integrations },
        { id: "notifications", label: "Notifications", content: notifications },
      ]} />
    </>
  );
}