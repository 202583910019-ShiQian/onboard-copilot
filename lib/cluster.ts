export interface ClusterResult {
  representative_question: string
  answer: string
  priority: 'high' | 'medium' | 'low'
  topic: string
  source_questions: string[]
}

export interface DraftFAQ extends ClusterResult {
  id: string
  created_at: string
  status: 'pending' | 'approved' | 'rejected'
}
