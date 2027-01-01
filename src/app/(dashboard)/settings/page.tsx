import { T } from "@/lib/i18n/use-t";
import { PageHeader } from "@/components/shared/page-header";
import { Tabs } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { StatusBadge } from "@/components/shared/status-badge";
import { Avatar } from "@/components/shared/avatar";
import { LanguageSelect } from "@/components/settings/language-select";
import { PushSettings } from "@/components/settings/push-settings";
import { supabaseEnabled } from "@/lib/supabase/env";
import { getCurrentUser, type UserProfile } from "@/lib/user";

export const metadata = { title: "Settings" };

function Section({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return (
    <Card className="max-w-3xl">
      <CardHeader><div><CardTitle><T>{title}</T></CardTitle><CardDescription><T>{description}</T></CardDescription></div></CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

const profile = (user: UserProfile) => (
  <Section title="Profile" description="Your personal details.">
    <div className="mb-6 flex items-center gap-4"><Avatar name={user.fullName} className="size-14 text-base" /><Button variant="outline" size="sm" disabled><T>{"Change photo"}</T></Button></div>
    <div className="grid gap-4 sm:grid-cols-2">
      <div><Label htmlFor="name"><T>{"Full name"}</T></Label><Input id="name" defaultValue={user.fullName} /></div>
      <div><Label htmlFor="email"><T>{"Email"}</T></Label><Input id="email" type="email" defaultValue={user.email} /></div>
      <LanguageSelect />
      <div><Label htmlFor="tz"><T>{"Timezone"}</T></Label><Select id="tz"><option><T>{"UTC+01:00 Casablanca"}</T></option><option><T>{"UTC+00:00 London"}</T></option><option><T>{"UTC-05:00 New York"}</T></option></Select></div>
    </div>
    <Button className="mt-6" disabled><T>{"Save changes"}</T></Button>
    <p className="mt-2 text-xs text-muted"><T>{"Editing your profile is not available yet."}</T></p>
  </Section>
);

const brand = (
  <Section title="Brand kit" description="Used by AI studios to keep generated content on brand.">
    <div className="grid gap-4 sm:grid-cols-2">
      <div><Label htmlFor="brand"><T>{"Brand name"}</T></Label><Input id="brand" placeholder="Your brand" /></div>
      <div><Label htmlFor="voice"><T>{"Brand voice"}</T></Label><Select id="voice"><option><T>{"Warm & grounded"}</T></option><option><T>{"Premium & minimal"}</T></option><option><T>{"Playful"}</T></option></Select></div>
    </div>
    <Button className="mt-6" disabled><T>{"Save brand kit"}</T></Button>
    <p className="mt-2 text-xs text-muted"><T>{"Brand kits are not saved yet."}</T></p>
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
          <div><p className="text-sm font-medium"><T>{i.name}</T></p><p className="text-xs text-muted"><T>{i.detail}</T> · <code>{i.env}</code></p></div>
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
          <div><p className="text-sm font-medium"><T>{n.l}</T></p><p className="text-xs text-muted"><T>{n.d}</T></p></div>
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