import JourneyView from '@/components/JourneyView'

export function generateStaticParams(): { session: string }[] {
  return [{ session: 'demo' }]
}

export const dynamicParams = false

export default function JourneyPage({ params }: { params: { session: string } }): React.ReactElement {
  return <JourneyView session={params.session} />
}
