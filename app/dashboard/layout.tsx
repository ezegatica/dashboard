import Navbar from '@components/Navbar';
import { requireAdmin } from '@gati/auth/nextjs';
import { gatiAuthConfig } from '@/lib/auth';

export const metadata = {
  title: "<Eze page='Admin' dashboard/>",
  description: 'Página Admin'
};

export default async function DashboardLayout({
  children
}: {
  children: React.ReactNode;
}) {
  await requireAdmin(gatiAuthConfig);
  return (
    <div className="min-h-full">
      <Navbar />
      {children}
    </div>
  );
}
