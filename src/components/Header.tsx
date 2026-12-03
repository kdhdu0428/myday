import { Icon } from './Icon'
import { taskListHref } from '../data/taskPeriods'

const menus = [
  { label: '홈', view: 'home', icon: 'home' },
  { label: '공유', view: 'share', icon: 'users' },
  { label: '할 일', view: 'tasks', icon: 'tasks' },
  { label: '일기', view: 'diary', icon: 'diary' },
  { label: '캘린더', view: 'calendar', icon: 'calendar' },
] as const

type Menu = (typeof menus)[number]['view']

export function Header({ activeMenu = 'home' }: { activeMenu?: Menu } = {}) {
  return (
    <header className="site-header">
      <div className="shell header-inner">
        <a href="./" className="brand">
          <span className="brand-icon"><Icon name="clover" /></span>
          나의 하루
        </a>
        <nav aria-label="주 메뉴">
          <ul className="menu">
            {menus.map(({ label, view, icon }) => (
              <li key={view}>
                <a href={view === 'tasks' ? taskListHref : view === 'home' ? './' : `?view=${view}`} className="menu-item"
                  aria-current={view === activeMenu ? 'page' : undefined}>
                  <Icon name={icon} />
                  {view === 'share' ? <span className="share-menu-label">{label}</span> : label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  )
}
