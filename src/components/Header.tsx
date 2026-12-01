import { Icon, type IconName } from './Icon'

const menus: { label: string; icon: IconName }[] = [
  { label: '홈', icon: 'home' },
  { label: '할 일', icon: 'tasks' },
  { label: '일기', icon: 'diary' },
  { label: '캘린더', icon: 'calendar' },
]

export function Header() {
  return (
    <header className="site-header">
      <div className="shell header-inner">
        <div className="brand">
          <span className="brand-icon"><Icon name="clover" /></span>
          나의 하루
        </div>
        <nav aria-label="주 메뉴">
          <ul className="menu">
            {menus.map(({ label, icon }) => (
              <li key={icon}>
                <button type="button" className="menu-item"
                  aria-current={icon === 'home' ? 'page' : undefined}
                  aria-disabled="true">
                  <Icon name={icon} />
                  {label}
                </button>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  )
}
