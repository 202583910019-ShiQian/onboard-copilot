export interface ChecklistTask {
  id: string
  title: string
  description: string
  day: number
  topic_id: string
  category: 'onboarding' | 'it' | 'hr' | 'training'
  priority: 'must' | 'should' | 'nice'
}

export interface ChecklistState {
  completed_ids: string[]
  completion_pct: number
  by_day: Record<number, { total: number; done: number }>
  next_task: ChecklistTask | null
  overdue: ChecklistTask[]
}
