// Shared by every /auth route (login, signup, etc.) — mirrors the current
// minimal white layout both pages use, so switching between them (e.g.
// tapping "Sign up" from login) shows something immediately instead of a
// blank gap while the destination page loads.
export default function AuthLoading() {
  return (
    <div className="flex flex-col h-full bg-background px-6 pb-10 overflow-y-auto animate-pulse">
      <div className="flex-1 flex flex-col justify-center w-full max-w-sm mx-auto gap-6">
        <div className="flex flex-col gap-3">
          <div className="h-6 w-24 rounded-full bg-secondary" />
          <div className="h-9 w-36 rounded-full bg-secondary" />
        </div>

        <div className="flex flex-col gap-3">
          <div className="h-12 w-full rounded-full bg-secondary" />
          <div className="h-12 w-full rounded-full bg-secondary" />
        </div>

        <div className="h-3 w-6 rounded-full bg-secondary mx-auto" />

        <div className="flex flex-col gap-4">
          <div className="h-12 w-full rounded-full bg-secondary" />
          <div className="h-12 w-full rounded-full bg-secondary" />
          <div className="h-12 w-full rounded-full bg-secondary" />
        </div>
      </div>
    </div>
  )
}
