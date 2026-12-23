'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Pacifico } from 'next/font/google'
import { createClient } from '@/lib/supabase/client'

const pacifico = Pacifico({
  subsets: ['latin'],
  weight: '400',
})

// Apple's actual logomark (silhouette with the bite and leaf) — lucide-react's
// "Apple" icon is a literal fruit, not the company logo, so build the real
// brand mark inline since it's not in the library. Same as login/page.tsx.
function AppleIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 384 512" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
      <path d="M318.7 268.7c-.2-36.7 16.4-64.4 50-84.8-18.8-26.9-47.2-41.7-84.7-44.6-35.5-2.8-74.3 20.7-88.5 20.7-15 0-49.4-19.7-76-19.7C63.3 141 4 184.8 4 273.1c0 26 4.8 52.9 14.3 80.6 12.8 36.7 59 126.7 107.2 125.2 25.2-.6 43-17.9 75.8-17.9 31.8 0 48.3 17.9 76.4 17.9 48.6-.7 90.4-82.5 102.6-119.3-65.2-30.7-61.6-90-61.6-90.9zm-56.6-164.2c27.3-32.4 24.8-61.9 24-72.5-24.1 1.4-52 16.4-67.9 34.9-17.5 19.8-27.8 44.3-25.6 71.9 26.1 2 49.9-11.4 69.5-34.3z" />
    </svg>
  )
}

// Google's standard multi-color "G" mark — same as login/page.tsx.
function GoogleIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg">
      <path
        fill="#4285F4"
        d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.717v2.258h2.908c1.702-1.567 2.684-3.874 2.684-6.615z"
      />
      <path
        fill="#34A853"
        d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332C2.438 15.983 5.482 18 9 18z"
      />
      <path
        fill="#FBBC05"
        d="M3.964 10.71c-.18-.54-.282-1.117-.282-1.71s.102-1.17.282-1.71V4.958H.957C.347 6.173 0 7.548 0 9s.348 2.827.957 4.042l3.007-2.332z"
      />
      <path
        fill="#EA4335"
        d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0 5.482 0 2.438 2.017.957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58z"
      />
    </svg>
  )
}

export default function SignupPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    const supabase = createClient()
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo:
          process.env.NEXT_PUBLIC_DEV_SUPABASE_REDIRECT_URL ??
          `${window.location.origin}/auth/callback`,
      },
    })
    if (error) {
      setError(error.message)
      setLoading(false)
    } else {
      setSuccess(true)
    }
  }

  if (success) {
    return (
      <div className="flex flex-col h-full bg-background px-6 pb-10 overflow-y-auto">
        <div className="flex-1 flex flex-col items-center justify-center text-center w-full max-w-sm mx-auto gap-4">
          <span className={`${pacifico.className} text-2xl leading-none text-foreground`}>
            Plated
          </span>
          <h1 className="text-2xl font-semibold text-foreground mt-2">Check your email</h1>
          <p className="text-sm text-muted-foreground max-w-[30ch]">
            We sent a confirmation link to <strong className="text-foreground">{email}</strong>.
            Click it to activate your account.
          </p>
          <Link
            href="/auth/login"
            className="text-sm font-medium text-foreground underline underline-offset-4 mt-2"
          >
            Back to login
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full bg-background px-6 pb-10 overflow-y-auto">
      <div className="flex-1 flex flex-col justify-center w-full max-w-sm mx-auto">
        <h1 className="text-2xl font-semibold text-foreground mb-8">
          <span className="block">Join</span>
          <span className={`${pacifico.className} block text-4xl text-primary mt-3`}>Plated</span>
        </h1>

        {/* Visual only for now — no OAuth logic wired up yet. */}
        <div className="flex flex-col gap-3 mb-6">
          <button
            type="button"
            className="flex h-12 w-full items-center justify-center gap-3 rounded-full border border-border px-4 text-sm font-medium text-foreground transition-colors hover:bg-secondary/50"
          >
            <GoogleIcon size={18} />
            Continue with Google
          </button>
          <button
            type="button"
            className="flex h-12 w-full items-center justify-center gap-3 rounded-full border border-border px-4 text-sm font-medium text-foreground transition-colors hover:bg-secondary/50"
          >
            <AppleIcon size={18} />
            Continue with Apple
          </button>
        </div>

        <p className="text-sm text-muted-foreground text-center mb-6">or</p>

        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="email" className="text-sm text-muted-foreground">
              Email
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="rounded-full border border-border bg-transparent px-5 py-3 text-base text-foreground placeholder:text-muted-foreground/50 outline-none focus-visible:ring-2 focus-visible:ring-foreground/20"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="password" className="text-sm text-muted-foreground">
              Password
            </label>
            <input
              id="password"
              type="password"
              autoComplete="new-password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Min 6 characters"
              className="rounded-full border border-border bg-transparent px-5 py-3 text-base text-foreground placeholder:text-muted-foreground/50 outline-none focus-visible:ring-2 focus-visible:ring-foreground/20"
            />
          </div>

          {error && (
            <p className="text-sm text-destructive">{error}</p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex h-12 w-full items-center justify-center rounded-full bg-foreground px-4 text-sm font-medium text-background mt-2 transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {loading ? 'Creating account…' : 'Create account'}
          </button>
        </form>

        <p className="text-sm text-muted-foreground text-center mt-8">
          Already have an account?{' '}
          <Link href="/auth/login" className="text-foreground font-medium underline underline-offset-4">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  )
}
