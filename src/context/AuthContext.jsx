import { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react'
import { supabase, isSupabaseConfigured } from '../utils/supabaseClient'
import { API_BASE_URL } from '../utils/apiClient'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      localStorage.removeItem('careerpilot_demo_user')
      const cached = localStorage.getItem('careerpilot_auth_user')
      if (cached) return JSON.parse(cached)
    } catch {}
    return null
  })
  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [isAdmin, setIsAdmin] = useState(false)
  const [adminRole, setAdminRole] = useState(null)
  const [adminLoading, setAdminLoading] = useState(false)

  // Multiple Target Profiles per user
  const [targetProfiles, setTargetProfiles] = useState([])
  const [activeProfile, setActiveProfile] = useState(null)
  const [needsOnboarding, setNeedsOnboarding] = useState(false)

  const isConfigured = isSupabaseConfigured()

  const adminCheckRef = useRef({ token: null, promise: null, result: null })

  const verifyAdminStatus = useCallback(async (accessToken) => {
    if (!accessToken) {
      setIsAdmin(false)
      setAdminRole(null)
      return { isAdmin: false, role: null, status: 401, error: 'No active session token.' }
    }
    const cache = adminCheckRef.current
    if (cache.token === accessToken && cache.result) {
      return cache.result
    }
    if (cache.token === accessToken && cache.promise) {
      return cache.promise
    }
    setAdminLoading(true)
    const reqPromise = (async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/admin/me`, {
          headers: { Authorization: `Bearer ${accessToken}` },
        })
        const data = await res.json().catch(() => ({}))
        if (res.ok && data?.is_admin) {
          const result = { isAdmin: true, role: data.role || 'admin', status: 200, error: null }
          adminCheckRef.current = { token: accessToken, promise: null, result }
          setIsAdmin(true)
          setAdminRole(result.role)
          return result
        }
        const result = {
          isAdmin: false,
          role: null,
          status: res.status,
          error: data?.detail || 'Administrator access denied.',
        }
        adminCheckRef.current = { token: accessToken, promise: null, result }
        setIsAdmin(false)
        setAdminRole(null)
        return result
      } catch {
        adminCheckRef.current = { token: null, promise: null, result: null }
        setIsAdmin(false)
        setAdminRole(null)
        return {
          isAdmin: false,
          role: null,
          status: 503,
          error: 'Unable to reach the admin verification server on port 8000.',
        }
      } finally {
        setAdminLoading(false)
      }
    })()
    adminCheckRef.current = { token: accessToken, promise: reqPromise, result: null }
    return reqPromise
  }, [])

  // Helper to load multiple target profiles
  const loadTargetProfiles = useCallback(async (userId, currentUser, mainProfile) => {
    if (!userId) return

    const storageKey = `careerpilot_target_profiles_${userId}`
    let loaded = []

    if (isConfigured && !userId.startsWith('demo-')) {
      try {
        const { data, error } = await supabase
          .from('user_target_profiles')
          .select('*')
          .eq('user_id', userId)
          .order('created_at', { ascending: true })

        if (!error && Array.isArray(data) && data.length > 0) {
          loaded = data
        }
      } catch (err) {
        console.warn('Could not query user_target_profiles table, using local cache:', err)
      }
    }

    // Fallback to localStorage cache
    if (loaded.length === 0) {
      try {
        const local = localStorage.getItem(storageKey)
        if (local) {
          const parsed = JSON.parse(local)
          if (Array.isArray(parsed) && parsed.length > 0) {
            loaded = parsed
          }
        }
      } catch {}
    }

    // Check if user has no target profiles setup yet
    if (loaded.length === 0) {
      const existingRole =
        mainProfile?.target_job_role || currentUser?.user_metadata?.target_job_role

      // If user has a preexisting non-null target role from previous sessions
      if (existingRole && existingRole !== 'None' && existingRole !== '') {
        const initialProfile = {
          id: 'prof-' + Date.now(),
          user_id: userId,
          profile_name: `${existingRole} Track`,
          target_job_role: existingRole,
          is_active: true,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        }
        loaded = [initialProfile]
        try {
          localStorage.setItem(storageKey, JSON.stringify(loaded))
        } catch {}
      } else {
        // First login / fresh registration: Prompt user to choose target job role!
        setNeedsOnboarding(true)
        setTargetProfiles([])
        setActiveProfile(null)
        return
      }
    }

    setTargetProfiles(loaded)
    const active = loaded.find((p) => p.is_active) || loaded[0]
    setActiveProfile(active)
    setNeedsOnboarding(false)
  }, [isConfigured])

  // Securely log user activity without passwords or tokens
  const logActivity = useCallback(async (userId, activityType, metadata = {}) => {
    if (!isConfigured || !userId) return
    try {
      await supabase.from('user_activity_logs').insert([
        {
          user_id: userId,
          activity_type: activityType,
          metadata: {
            ...metadata,
            timestamp: new Date().toISOString(),
            userAgent: navigator.userAgent,
          },
        },
      ])
    } catch (err) {
      console.warn('Could not record activity log:', err)
    }
  }, [isConfigured])

  // Fetch student profile from public.profiles table
  const fetchProfile = useCallback(async (userId, currentUser) => {
    if (!isConfigured || !userId) {
      return
    }

    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single()

      if (error && error.code !== 'PGRST116') {
        console.error('Error fetching profile:', error.message)
      }

      let activeProf = data
      if (data) {
        setProfile(data)
      } else if (currentUser) {
        // If trigger hasn't completed or profile is missing, fallback to metadata
        const fallback = {
          id: userId,
          full_name: currentUser.user_metadata?.full_name || currentUser.email?.split('@')[0] || 'Student',
          college: currentUser.user_metadata?.college || '',
          degree: currentUser.user_metadata?.degree || '',
          branch: currentUser.user_metadata?.branch || '',
          graduation_year: currentUser.user_metadata?.graduation_year || '2026',
          target_job_role: currentUser.user_metadata?.target_job_role || '',
          avatar_url: null,
        }
        setProfile(fallback)
        activeProf = fallback
      }

      await loadTargetProfiles(userId, currentUser, activeProf)
    } catch (err) {
      console.error('Failed to load profile:', err)
    }
  }, [isConfigured, loadTargetProfiles])

  // Listen to auth state changes (persistent session handling)
  useEffect(() => {
    let mounted = true

    if (!isConfigured) {
      setLoading(false)
      return () => {
        mounted = false
      }
    }

    // Check active Supabase session on mount with a strict 2s timeout
    const sessionTimeout = setTimeout(() => {
      if (mounted) setLoading(false)
    }, 2000)

    Promise.race([
      supabase.auth.getSession(),
      new Promise((_, reject) => setTimeout(() => reject(new Error('Session fetch timeout')), 2000))
    ]).then(async ({ data: { session } = {} } = {}) => {
      if (!mounted) return
      clearTimeout(sessionTimeout)

      setSession(session)
      setUser(session?.user ?? null)
      if (session?.user) {
        try {
          localStorage.setItem('careerpilot_auth_user', JSON.stringify(session.user))
        } catch {}
        fetchProfile(session.user.id, session.user)
        await verifyAdminStatus(session.access_token)
      } else {
        localStorage.removeItem('careerpilot_auth_user')
        setIsAdmin(false)
        setAdminRole(null)
      }
      if (mounted) setLoading(false)
    }).catch(() => {
      if (!mounted) return
      clearTimeout(sessionTimeout)
      setLoading(false)
    })

    // Listen for auth events (SIGN_IN, SIGN_OUT, TOKEN_REFRESHED, PASSWORD_RECOVERY)
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, currentSession) => {
        if (!mounted) return

        setSession(currentSession)
        setUser(currentSession?.user ?? null)

        if (currentSession?.user) {
          try {
            localStorage.setItem('careerpilot_auth_user', JSON.stringify(currentSession.user))
          } catch {}
          await fetchProfile(currentSession.user.id, currentSession.user)
          await verifyAdminStatus(currentSession.access_token)
        } else {
          localStorage.removeItem('careerpilot_auth_user')
          setProfile(null)
          setIsAdmin(false)
          setAdminRole(null)
        }

        setLoading(false)
      }
    )

    return () => {
      mounted = false
      subscription?.unsubscribe()
    }
  }, [isConfigured, fetchProfile, verifyAdminStatus])

  // Signup with Supabase (Does NOT ask for target job role at registration)
  const signUp = async ({
    email,
    password,
    fullName,
    college,
    degree,
    branch,
    graduationYear,
  }) => {
    if (!isConfigured) {
      return {
        data: null,
        error: new Error('Authentication service is not configured.'),
        needsEmailConfirmation: false,
      }
    }

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: fullName,
          college,
          degree,
          branch,
          graduation_year: graduationYear,
        },
        emailRedirectTo: `${window.location.origin}/dashboard`,
      },
    })

    if (error) return { data: null, error, needsEmailConfirmation: false }

    const needsEmailConfirmation = data.user && !data.session

    // If user got an instant session (email confirmation off in Supabase)
    if (data.user && data.session) {
      await logActivity(data.user.id, 'REGISTRATION_SUCCESS', { email })
      await fetchProfile(data.user.id, data.user)
    }

    return { data, error: null, needsEmailConfirmation }
  }

  // Sign in with Supabase
  const signIn = async ({ email, password }) => {
    if (!isConfigured) {
      return { data: null, error: new Error('Authentication service is not configured.') }
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    })

    if (error) return { data: null, error }

    if (data.user) {
      await logActivity(data.user.id, 'LOGIN', {
        provider: 'email',
        time: new Date().toISOString(),
      })
      await fetchProfile(data.user.id, data.user)
      if (data.session?.access_token) {
        await verifyAdminStatus(data.session.access_token)
      }
    }

    return { data, error: null }
  }

  // Sign out
  const signOut = async () => {
    if (user?.id) {
      await logActivity(user.id, 'LOGOUT')
    }

    if (isConfigured) {
      try {
        await supabase.auth.signOut()
      } catch {}
    }

    localStorage.removeItem('careerpilot_demo_user')
    localStorage.removeItem('careerpilot_auth_user')

    setUser(null)
    setSession(null)
    setProfile(null)
    adminCheckRef.current = { token: null, promise: null, result: null }
    setIsAdmin(false)
    setAdminRole(null)
    setTargetProfiles([])
    setActiveProfile(null)
    setNeedsOnboarding(false)
  }

  // Send password reset email
  const resetPassword = async (email) => {
    if (!isConfigured) {
      return { data: {}, error: null }
    }

    return await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    })
  }

  // Update password
  const updatePassword = async (newPassword) => {
    if (!isConfigured) {
      return { data: {}, error: null }
    }

    const { data, error } = await supabase.auth.updateUser({
      password: newPassword,
    })

    if (!error && user?.id) {
      await logActivity(user.id, 'PASSWORD_UPDATED')
    }

    return { data, error }
  }

  // Update profile
  const updateProfile = async (updates) => {
    if (!user?.id) return { data: null, error: new Error('User not authenticated') }

    if (!isConfigured) {
      return { data: null, error: new Error('Supabase is not configured.') }
    }

    try {
      const { data, error } = await supabase
        .from('profiles')
        .update({
          ...updates,
          updated_at: new Date().toISOString(),
        })
        .eq('id', user.id)
        .select()
        .single()

      if (error) return { data: null, error }

      setProfile(data)
      await logActivity(user.id, 'PROFILE_UPDATED', { fields: Object.keys(updates) })
      return { data, error: null }
    } catch (err) {
      return { data: null, error: err }
    }
  }

  // Create a new target job profile under this email account (1 job target per profile)
  const createTargetProfile = async ({ profile_name, target_job_role, set_active = true }) => {
    if (!user?.id) return { data: null, error: new Error('User not authenticated') }

    const cleanRole = target_job_role.trim()
    const cleanName = profile_name.trim() || `${cleanRole} Track`
    const storageKey = `careerpilot_target_profiles_${user.id}`

    const newProfile = {
      id: 'prof-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6),
      user_id: user.id,
      profile_name: cleanName,
      target_job_role: cleanRole,
      is_active: set_active,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }

    const updatedList = targetProfiles.map((p) => (set_active ? { ...p, is_active: false } : p))
    updatedList.push(newProfile)

    setTargetProfiles(updatedList)
    if (set_active) {
      setActiveProfile(newProfile)
      setNeedsOnboarding(false)
    }

    // Persist to localStorage
    try {
      localStorage.setItem(storageKey, JSON.stringify(updatedList))
    } catch {}

    // Persist to Supabase if configured
    if (isConfigured) {
      try {
        if (set_active) {
          await supabase
            .from('user_target_profiles')
            .update({ is_active: false })
            .eq('user_id', user.id)
        }
        await supabase.from('user_target_profiles').insert([newProfile])
      } catch (err) {
        console.warn('Supabase target profile insert fallback:', err)
      }
    }

    if (set_active) {
      await updateProfile({ target_job_role: cleanRole })
      window.dispatchEvent(
        new CustomEvent('careerpilot_profile_switched', { detail: newProfile })
      )
    }

    return { data: newProfile, error: null }
  }

  // Switch active target profile
  const switchActiveProfile = async (profileId) => {
    if (!user?.id) return
    const target = targetProfiles.find((p) => p.id === profileId)
    if (!target) return

    const updatedList = targetProfiles.map((p) => ({
      ...p,
      is_active: p.id === profileId,
    }))

    setTargetProfiles(updatedList)
    setActiveProfile(target)

    const storageKey = `careerpilot_target_profiles_${user.id}`
    try {
      localStorage.setItem(storageKey, JSON.stringify(updatedList))
    } catch {}

    if (isConfigured) {
      try {
        await supabase
          .from('user_target_profiles')
          .update({ is_active: false })
          .eq('user_id', user.id)

        await supabase
          .from('user_target_profiles')
          .update({ is_active: true })
          .eq('id', profileId)
      } catch (err) {
        console.warn('Supabase switch profile fallback:', err)
      }
    }

    await updateProfile({ target_job_role: target.target_job_role })
    window.dispatchEvent(
      new CustomEvent('careerpilot_profile_switched', { detail: target })
    )
  }

  // Delete a target profile (cannot delete if it's the only one)
  const deleteTargetProfile = async (profileId) => {
    if (targetProfiles.length <= 1) {
      return { error: new Error('You must keep at least one target profile.') }
    }

    const remaining = targetProfiles.filter((p) => p.id !== profileId)
    const wasActive = activeProfile?.id === profileId
    let newActive = activeProfile

    if (wasActive) {
      remaining[0].is_active = true
      newActive = remaining[0]
      setActiveProfile(newActive)
      await updateProfile({ target_job_role: newActive.target_job_role })
      window.dispatchEvent(
        new CustomEvent('careerpilot_profile_switched', { detail: newActive })
      )
    }

    setTargetProfiles(remaining)
    const storageKey = `careerpilot_target_profiles_${user?.id}`
    try {
      localStorage.setItem(storageKey, JSON.stringify(remaining))
    } catch {}

    if (isConfigured && user?.id) {
      try {
        await supabase.from('user_target_profiles').delete().eq('id', profileId)
        if (wasActive) {
          await supabase
            .from('user_target_profiles')
            .update({ is_active: true })
            .eq('id', newActive.id)
        }
      } catch (err) {
        console.warn('Supabase delete profile fallback:', err)
      }
    }

    return { error: null }
  }

  // Update target profile metadata
  const updateTargetProfile = async (profileId, updates) => {
    const updatedList = targetProfiles.map((p) => {
      if (p.id === profileId) {
        return { ...p, ...updates, updated_at: new Date().toISOString() }
      }
      return p
    })
    setTargetProfiles(updatedList)

    const updatedActive = updatedList.find((p) => p.is_active)
    if (updatedActive && updates.target_job_role) {
      setActiveProfile(updatedActive)
      await updateProfile({ target_job_role: updates.target_job_role })
      window.dispatchEvent(
        new CustomEvent('careerpilot_profile_switched', { detail: updatedActive })
      )
    }

    const storageKey = `careerpilot_target_profiles_${user?.id}`
    try {
      localStorage.setItem(storageKey, JSON.stringify(updatedList))
    } catch {}

    if (isConfigured && user?.id) {
      try {
        await supabase.from('user_target_profiles').update(updates).eq('id', profileId)
      } catch (err) {}
    }
  }

  const value = {
    user,
    session,
    profile,
    loading,
    isAdmin,
    adminRole,
    adminLoading,
    verifyAdminStatus,
    isConfigured,
    targetProfiles,
    activeProfile,
    needsOnboarding,
    setNeedsOnboarding,
    createTargetProfile,
    switchActiveProfile,
    deleteTargetProfile,
    updateTargetProfile,
    signUp,
    signIn,
    signOut,
    resetPassword,
    updatePassword,
    updateProfile,
    logActivity,
    refreshProfile: () => user && fetchProfile(user.id, user),
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}

