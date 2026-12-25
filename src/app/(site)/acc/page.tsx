import type { Metadata } from 'next'

import { PageShell } from '@/components/layout/PageShell'
import { AccApplicationForm } from '@/components/student/AccApplicationForm'
import { getFaculties } from '@/lib/content'
import { pageMetadata } from '@/lib/seo'

/**
 * The consultancy candidate form, reached from the masthead Login menu.
 *
 * `noindex`, and disallowed in robots.txt, like the other entries in that
 * menu. Not because anything here is secret — the page is open, and has to
 * be — but because a form that collects a named candidate's Aadhaar has no
 * business being a search result for "JNU admission". The page people
 * searching for that should land on is /admission/process/.
 *
 * Its submissions go to the same admissions queue as that form; see
 * AccApplicationForm and api/applications.
 */

export async function generateMetadata(): Promise<Metadata> {
  return pageMetadata({
    title: 'ACC Login',
    description: 'Consultancy submission of candidate admission applications.',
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
      intro="Submit a candidate's admission application. Fields marked * are required; the admissions office can follow up on the rest."
    >
      <AccApplicationForm programmes={options} />
    </PageShell>
  )
}
