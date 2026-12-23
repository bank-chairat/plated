/** Only for things that went wrong. */
export default function GroceriesAlerts({ loadError, actionError }: { loadError: string | null; actionError: string | null }) {
  const message = loadError ? `Couldn’t load your groceries: ${loadError}` : actionError
  return message ? <p role="alert" className="px-6 pt-3 text-sm font-light text-destructive">{message}</p> : null
}
