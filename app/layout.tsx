import type { Metadata } from 'next';
import './globals.css';
import { ThemeProvider } from '@/components/theme-provider';
import { AppShell } from '@/components/app-shell';
import { getSession } from '@/lib/auth';

export const metadata: Metadata = {
  title: 'LIPA BUDGET TRACKER — Where Does the Money Go?',
  description:
    'Monitor, organize and analyze historical government budget allocations and expenditures of Lipa City, Batangas.',
};

const themeScript = `
(function(){
  try {
    var t = localStorage.getItem('lipa-theme');
    if (t === 'dark') document.documentElement.classList.add('dark');
  } catch(e){}
})();
`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <ThemeProvider>
          <AppShell session={session}>{children}</AppShell>
        </ThemeProvider>
      </body>
    </html>
  );
}
