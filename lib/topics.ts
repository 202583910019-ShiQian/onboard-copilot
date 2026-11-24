export interface TopicCoverage {
  topic_id: string
  label: string
  icon: string
  questions_asked: number
  gap_count: number
  chunk_count: number
  coverage_score: number
  risk_level: 'safe' | 'watch' | 'danger'
}
