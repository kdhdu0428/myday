export function ImportantTaskCheckbox({ defaultChecked, checked, onChange, disabled = false }: {
  defaultChecked?: boolean
  checked?: boolean
  onChange?: (checked: boolean) => void
  disabled?: boolean
}) {
  return (
    <label className="important-task-checkbox">
      <input type="checkbox" name="is_important" defaultChecked={defaultChecked} checked={checked} disabled={disabled}
        onChange={onChange && ((event) => onChange(event.currentTarget.checked))} />
      <span className="important-task-star" aria-hidden="true">★</span>
      핵심 업무
    </label>
  )
}
