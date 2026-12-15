import type { Metadata, Viewport } from 'next';
import './globals.css';


export const metadata: Metadata = {
  title: 'LeadVerify — B2B Sales Intelligence · South Africa',
  description: 'Real sales conversations, verified from the first call. We find the right prospects, reach the decision-makers who matter and book the meetings.',
  other: {
    'business-profile-verification': 'CXLy79o3RvAiF5elZ9SGPFSavzX9ShkKPMsiEnylJ_8',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, background: '#fff', fontFamily: 'Inter, sans-serif', color: '#44546A' }}>
        {children}
      </body>
    </html>
  );
}
