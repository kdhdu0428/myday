import { Header } from './components/Header'
import { Icon } from './components/Icon'
import { DiaryCard, TasksCard } from './components/SummaryCards'
import { TaskCategoryCards } from './components/TaskCategoryCards'
import { diaryEntries, sampleDate, sampleWeather, tasks, weatherIcons } from './data/home'
import './App.css'

const dateFormatter = new Intl.DateTimeFormat('ko-KR', {
  dateStyle: 'full',
  timeZone: 'UTC',
})

function App() {
  const weatherIcon = weatherIcons[sampleWeather.condition]

  return (
    <>
      <Header />
      <main className="shell dashboard">
        <div className="overview">
          <section className="card day-card" aria-labelledby="day-title">
            <span className="icon-box pink"><Icon name="calendar" /></span>
            <div className="day-heading">
              <h1 id="day-title">오늘의 하루</h1>
              <time dateTime={sampleDate}>{dateFormatter.format(new Date(sampleDate))}</time>
            </div>
          </section>
          <section className="card weather-card" aria-labelledby="weather-title">
            <div>
              <h2 id="weather-title">오늘의 날씨</h2>
              <div className="weather-reading">
                <p className="temperature">{sampleWeather.temperature}°C</p>
                <p className="weather-condition">{sampleWeather.condition}</p>
              </div>
            </div>
            <span className="weather-icon" data-icon={weatherIcon}><Icon name={weatherIcon} /></span>
          </section>
        </div>
        <TaskCategoryCards />
        <div className="summaries">
          <TasksCard tasks={tasks} />
          <DiaryCard entries={diaryEntries} />
        </div>
      </main>
    </>
  )
}

export default App
