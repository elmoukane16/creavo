import { PageHeader } from "@/components/shared/page-header";
import { Tabs } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { StatusBadge } from "@/components/shared/status-badge";
import { Avatar } from "@/components/shared/avatar";
import { workspace } from "@/lib/data/account";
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
    <div className="mb-6 flex items-center gap-4"><Avatar name={user.fullName} className="size-14 text-base" /><Button variant="outline" size="sm">Change photo</Button></div>
    <div className="grid gap-4 sm:grid-cols-2">
      <div><Label htmlFor="name">Full name</Label><Input id="name" defaultValue={user.fullName} /></div>
      <div><Label htmlFor="email">Email</Label><Input id="email" type="email" defaultValue={user.email} /></div>
      <div><Label htmlFor="lang">Language</Label><Select id="lang"><option>English</option><option>Français</option><option>العربية</option></Select></div>
      <div><Label htmlFor="tz">Timezone</Label><Select id="tz"><option>UTC+01:00 Casablanca</option><option>UTC+00:00 London</option><option>UTC-05:00 New York</option></Select></div>
    </div>
    <Button className="mt-6">Save changes</Button>
  </Section>
);

const brand = (
  <Section title="Brand kit" description="Used by AI studios to keep generated content on brand.">
    <div className="grid gap-4 sm:grid-cols-2">
      <div><Label htmlFor="brand">Brand name</Label><Input id="brand" defaultValue={workspace.name} /></div>
      <div><Label htmlFor="voice">Brand voice</Label><Select id="voice"><option>Warm & grounded</option><option>Premium & minimal</option><option>Playful</option></Select></div>
    </div>
    <p className="mb-2 mt-6 text-sm font-medium">Brand colors</p>
    <div className="flex gap-3">
      {["#171717", "#F5F3EF", "#F07842", "#8A6F4E"].map((c) => (
        <div key={c} className="text-center"><span className="block size-12 rounded-lg border border-line" style={{ background: c }} /><span className="mt-1 block text-[11px] text-muted">{c}</span></div>
      ))}
    </div>
    <Button className="mt-6">Save brand kit</Button>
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
          <StatusBadge status="Disconnected" />
        </li>
      ))}
    </ul>
  </Section>
);

const notifications = (
  <Section title="Notifications" description="Choose what we email you about.">
    <ul className="divide-y divide-line">
      {[
        { l: "New orders", d: "When a customer places an order", on: true },
        { l: "Generation complete", d: "When a video or image set is ready", on: true },
        { l: "Low credits", d: "When you drop below 15% of your balance", on: true },
        { l: "Product updates", d: "News and new features", on: false },
      ].map((n) => (
        <li key={n.l} className="flex items-center justify-between gap-4 py-3.5">
          <div><p className="text-sm font-medium">{n.l}</p><p className="text-xs text-muted">{n.d}</p></div>
          <Switch defaultChecked={n.on} aria-label={n.l} />
        </li>
      ))}
    </ul>
  </Section>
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