import { Header } from '../components/Header'
import { Icon } from '../components/Icon'
import './BrowsePages.css'

export function SharePage() {
  return (
    <>
      <Header activeMenu="share" />
      <main className="shell dashboard browse-page">
        <div className="summary-title">
          <span className="icon-box diary"><Icon name="users" /></span>
          <h1>공유</h1>
        </div>
      </main>
    </>
  )
}
