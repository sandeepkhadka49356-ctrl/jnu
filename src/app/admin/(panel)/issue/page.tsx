import { DocumentIssuer } from '@/components/admin/DocumentIssuer'
import { PageHeader } from '@/components/admin/ui'

export default function Page() {
  return (
    <div>
      <PageHeader
        title="Issue documents"
        description="Find a student, then print their statement of marks, degree, migration or provisional certificate. Every print is recorded."
      />
      <DocumentIssuer />
    </div>
  )
}
