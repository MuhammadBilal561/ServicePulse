import { ButtonLink, Button, PageHeader } from '../components/ui'

export function NotFoundPage() {
  return (
    <>
      <PageHeader title="Page not found" description="The address may be wrong, or the page may have moved." />
      <ButtonLink to="/">Go to the dashboard</ButtonLink>
    </>
  )
}

/** Last resort when a page crashes or its code can't be loaded. */
export function CrashPage() {
  return (
    <div className="p-6">
      <PageHeader title="Something went wrong" description="Reloading the page usually fixes this." />
      <Button onClick={() => window.location.reload()}>Reload</Button>
    </div>
  )
}
