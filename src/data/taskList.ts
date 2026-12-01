export type TaskListItem = {
  id: string
  title: string
  date: string
} & ({ completed: false; progress: number } | { completed: true })

export const sampleTasks: TaskListItem[] = [
  { id: 'weekly-plan', title: '이번 주 일정 정리하기', date: '2026-12-01', completed: false, progress: 40 },
  { id: 'reading', title: '책 20쪽 읽기', date: '2026-12-02', completed: false, progress: 65 },
  { id: 'walk', title: '점심시간에 산책하기', date: '2026-12-01', completed: true },
  { id: 'desk', title: '책상 정리하기', date: '2026-11-30', completed: true },
  { id: 'journal', title: '하루를 짧게 기록하기', date: '2026-11-30', completed: true },
]
