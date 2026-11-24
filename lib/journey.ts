export interface TopicProgress {
  topic_id: string
  label: string
  icon: string
  milestone_day: number
  explored: boolean
  question_count: number
  description: string
}

export interface JourneyState {
  session_id: string
  day_offset: number
  topic_progress: TopicProgress[]
  completion_pct: number
  suggested_next: TopicProgress | null
  total_questions: number
}
