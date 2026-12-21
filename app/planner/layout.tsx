import type { Metadata, Viewport } from 'next';

export const metadata: Metadata = {
  title: 'Life Planner — Tasks, Auto-Ringing Alarms, Vision & Goals',
  description:
    'Standalone free Life Planner app for Android Mobile, Tablet & Laptop with custom categories, flexible repeats, WhatsApp reminders, auto-ringing alarms, Vision, Action Plan, Goals, Words & Diamond People.',
  manifest: '/manifest-planner.webmanifest',
  icons: {
    icon: '/icon.png',
    apple: '/icon.png',
  },
};

export const viewport: Viewport = {
  themeColor: '#0f766e',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
};

export default function StandalonePlannerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 antialiased selection:bg-teal-200 selection:text-teal-950">
      {children}
    </div>
  );
}
