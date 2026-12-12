import { connection } from 'next/server';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await connection();
  return children;
}
