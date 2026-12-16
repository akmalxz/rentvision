import { Moon, Sun } from 'lucide-react';
import { useTheme } from './useTheme';

export default function ThemeSelect() {
  const { resolvedTheme, changeTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';
  const ThemeIcon = isDark ? Moon : Sun;

  return (
    <button
      type="button"
      aria-label="Mod gelap"
      aria-pressed={isDark}
      title={isDark ? 'Tukar ke mod cerah' : 'Tukar ke mod gelap'}
      onClick={() => changeTheme(isDark ? 'light' : 'dark')}
      className="grid size-11 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-subtle hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
    >
      <ThemeIcon size={20} aria-hidden="true" />
    </button>
  );
}
