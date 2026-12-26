import type { Metadata } from 'next'

import { PageShell } from '@/components/layout/PageShell'
import { AccPortal } from '@/components/student/AccPortal'
import { getFaculties } from '@/lib/content'
import { pageMetadata } from '@/lib/seo'

/**
 * The consultancy sign-in and dashboard, from the masthead Login menu.
 *
 * `noindex`, and disallowed in robots.txt, like the other entries in that
 * menu. Not because anything here is secret — the page is open, and has to
 * be — but because a form that collects a named candidate's Aadhaar has no
 * business being a search result for "JNU admission". The page people
 * searching for that should land on is /admission/process/.
 *
 * Its submissions go to the same admissions queue as that form; see
 * AccPortal, AccApplicationForm and api/applications.
 */

export async function generateMetadata(): Promise<Metadata> {
  return pageMetadata({
    title: 'ACC Login',
    description: 'Consultancy sign-in for submitting candidate admission applications.',
    path: '/acc/',
    noindex: true,
  })
}

export default async function AccPage() {
  const faculties = await getFaculties()

  // Only faculties with programmes can be applied to.
  const options = faculties
    .filter((f) => f.programmes.length > 0)
    .map((f) => ({
      faculty: f.name,
      programmes: f.programmes.map((p) => ({ name: p.name, award: p.award })),
    }))

  return (
    <PageShell
      title="ACC Login"
      crumbs={[{ name: 'ACC Login', path: '/acc/' }]}
      intro="Consultancy sign-in. Submit candidates for admission and see what has become of the ones you have sent."
    >
      <AccPortal programmes={options} />
    </PageShell>
  )
}
