'use client';
import { useEffect, useState } from 'react';
import { Button, Card, PageHead, cx } from '@/components/ui';
import { THEME_KEY, isThemeChoice, resolveTheme, type ThemeChoice } from '@/lib/theme';
import { useKart } from '@/mock/StoreProvider';

const OPTIONS: { id: ThemeChoice; label: string; note: string }[] = [
  { id: 'light', label: 'Light', note: 'Bright surfaces' },
  { id: 'dark', label: 'Dark', note: 'Easier on the eyes at night' },
  { id: 'system', label: 'System', note: 'Match your device' },
];

export default function SettingsPage() {
  const [choice, setChoice] = useState<ThemeChoice>('system');
  const { k, me, act } = useKart();
  const student = me?.roles.includes('student') ? me : null;
  const pending = student
    ? k.db.verifications.some(v => v.userId === student.id && v.kind === 'student' && v.status === 'pending')
    : false;

  useEffect(() => {
    const stored = localStorage.getItem(THEME_KEY);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read the persisted choice after mount
    if (isThemeChoice(stored)) setChoice(stored);
  }, []);

  useEffect(() => {
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const apply = () => { document.documentElement.dataset.theme = resolveTheme(choice, mq.matches); };
    apply();
    if (choice !== 'system') return;
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [choice]);

  const pick = (c: ThemeChoice) => { setChoice(c); localStorage.setItem(THEME_KEY, c); };

  return (
    <>
      <PageHead kicker="PREFERENCES" title="Settings" sub="Saved on this device." />
      <Card>
        <h2 className="mb-3 font-display text-lg font-bold">Appearance</h2>
        <div role="radiogroup" aria-label="Theme" className="grid gap-3 sm:grid-cols-3">
          {OPTIONS.map(o => (
            <button key={o.id} type="button" role="radio" aria-checked={choice === o.id} onClick={() => pick(o.id)}
              className={cx('rounded-xl border-2 p-4 text-left text-xs', choice === o.id ? 'border-brand-900' : 'border-line')}>
              <b className="block font-display text-base">{o.label}</b><span className="text-muted">{o.note}</span>
            </button>
          ))}
        </div>
      </Card>

      {student && (
        <Card className="mt-4">
          <h2 className="mb-3 font-display text-lg font-bold">Campus verification</h2>
          {student.studentVerified ? (
            <p className="text-xs text-muted">
              <b className="text-x2f7a45">✓ Campus e-mail verified.</b> Your listings and tasks show the student badge.
            </p>
          ) : pending ? (
            <p className="text-xs text-muted">The campus office is reviewing your verification request.</p>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="max-w-md text-xs text-muted">
                Ask the campus office to confirm your campus e-mail. Verified students get a badge on their
                marketplace listings and task posts, so buyers and posters know they are from this campus.
              </p>
              <Button size="sm" variant="secondary" onClick={() => act(kart => kart.requestStudentVerification(student), 'Verification requested')}>
                Request verification
              </Button>
            </div>
          )}
        </Card>
      )}
    </>
  );
}
