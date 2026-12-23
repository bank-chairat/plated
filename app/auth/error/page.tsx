import Link from 'next/link'

export default function AuthErrorPage() {
  return (
    <div className="flex flex-col items-center justify-center min-h-svh gap-4 p-6 text-center">
      <div className="size-14 rounded-full bg-destructive/10 flex items-center justify-center">
        <span className="text-2xl">⚠️</span>
      </div>
      <h1 className="text-lg font-semibold text-foreground">Authentication error</h1>
      <p className="text-sm text-muted-foreground max-w-[28ch]">
        Something went wrong during sign in. Please try again.
      </p>
      <Link
        href="/auth/login"
        className="text-sm font-medium text-primary underline underline-offset-4"
      >
        Back to login
      </Link>
    </div>
  )
}
