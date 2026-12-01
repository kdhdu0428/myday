import { Header } from '../components/Header'
import { Icon } from '../components/Icon'
import { sampleDate } from '../data/home'
import './BrowsePages.css'

const weekdays = ['일', '월', '화', '수', '목', '금', '토']
const date = new Date(sampleDate)
const year = date.getUTCFullYear()
const month = date.getUTCMonth()
const firstWeekday = new Date(Date.UTC(year, month, 1)).getUTCDay()
const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate()
const weekCount = Math.ceil((firstWeekday + daysInMonth) / weekdays.length)

export function CalendarPage({ shared = false }: { shared?: boolean }) {
  return (
    <>
      <Header activeMenu={shared ? 'share' : 'calendar'} />
      <main className="shell dashboard browse-page">
        <div className="summary-title">
          <span className="icon-box pink"><Icon name="calendar" /></span>
          <h1>{shared ? '공유캘린더' : '캘린더'}</h1>
        </div>
        <div className="card">
          <table className="month-calendar">
            <caption>{year}년 {month + 1}월</caption>
            <thead>
              <tr>{weekdays.map((day) => <th key={day} scope="col">{day}</th>)}</tr>
            </thead>
            <tbody>
              {Array.from({ length: weekCount }, (_, week) => (
                <tr key={week}>
                  {weekdays.map((weekday, index) => {
                    const day = week * weekdays.length + index - firstWeekday + 1

                    return (
                      <td key={weekday}>
                        {day >= 1 && day <= daysInMonth && <span>{day}</span>}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </main>
    </>
  )
}
