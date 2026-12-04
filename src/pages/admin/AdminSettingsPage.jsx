import { ShieldCheck } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'

export default function AdminSettingsPage() {
  const { user, adminRole } = useAuth()

  return (
    <div className="space-y-6 max-w-2xl">
      <h1 className="text-2xl font-bold text-white">Administrator Settings</h1>
      <div className="rounded-2xl bg-[#0D162D]/90 border border-[#E2E8F0] p-6 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] flex items-center justify-center">
            <ShieldCheck className="w-5 h-5 text-[#0D9488]" />
          </div>
          <div>
            <p className="text-sm font-bold text-white">{user?.email}</p>
            <p className="text-xs text-[#0D9488] uppercase tracking-wider">Role: {adminRole || 'admin'}</p>
          </div>
        </div>
        <p className="text-xs text-[#475569] leading-relaxed">
          Administrator roles are managed exclusively through the Supabase <code className="text-[#0D9488]">public.admin_users</code> table using trusted server-side or SQL Editor privileges. Ordinary student accounts cannot grant or modify admin permissions.
        </p>
      </div>
    </div>
  )
}
