import { Icon } from './Icon'

const menus = [
  { label: '홈', icon: 'home' },
  { label: '할 일', icon: 'tasks' },
  { label: '일기', icon: 'diary' },
  { label: '캘린더', icon: 'calendar' },
] as const

type Menu = (typeof menus)[number]['icon']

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
            {menus.map(({ label, icon }) => (
              <li key={icon}>
                <a href={icon === 'home' ? './' : `?view=${icon}`} className="menu-item"
                  aria-current={icon === activeMenu ? 'page' : undefined}>
                  <Icon name={icon} />
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  )
}
