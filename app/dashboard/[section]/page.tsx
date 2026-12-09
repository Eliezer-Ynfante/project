import { notFound } from 'next/navigation'
import { DashboardPage } from '@/components/dashboard/dashboard-page'

const validSections = [
  'products',
  'categories',
  'inventory',
  'orders',
  'customers',
  'reports',
  'users',
  'settings',
  'profile',
]

export default async function Page({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params
  if (!validSections.includes(section)) notFound()
  return <DashboardPage section={section} />
}
