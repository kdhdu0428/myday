export const taskGroups = [
  { id: 'today', title: '오늘 할 일', items: ['오늘 일정 확인하기', '회의 자료 준비하기'] },
  { id: 'tomorrow', title: '내일 할 일', items: ['오전 회의 안건 정리하기', '읽을 자료 챙기기'] },
  { id: 'weekly', title: '주간 할 일', items: ['이번 주 일정 점검하기', '주간 업무 요약 작성하기'] },
  { id: 'priority', title: '핵심 업무', items: ['기획안 초안 작성하기', '검토 의견 반영하기'] },
] as const

export const shareSamples = {
  shared: { title: '주간 업무 회의', details: '이번 주 일정과 담당 업무를 함께 확인합니다.' },
  projects: { title: '서비스 화면 개선', details: '화면 초안 검토를 마쳤습니다. 다음 회의에서 수정 사항을 확인합니다.' },
}
