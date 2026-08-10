import { useEffect, useState } from 'react';
import LoginFormV2 from '../components/LoginFormV2';
import LoginSystemPreview from '../components/LoginSystemPreview';
import AppShell from '../components/AppShell';
import { LanguageSwitch, useLanguage } from '../lib/i18n';
import { clearAuthSession, getStoredToken } from '../lib/authSession';
import ThemeControl from '../components/ThemeControl';
import loginStyles from '../styles/LoginPage.module.css';

function LoginPage({ onAuthenticated }) {
  const { t } = useLanguage();
  const [systemStatus, setSystemStatus] = useState('checking');

  useEffect(() => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 4500);
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || '/backend';
    fetch(`${apiUrl}/`, { signal: controller.signal })
      .then(async (response) => ({ ok: response.ok, payload: await response.json().catch(() => ({})) }))
      .then(({ ok, payload }) => {
        if (!ok) setSystemStatus('unavailable');
        else setSystemStatus(payload?.message ? 'ready' : 'unavailable');
      })
      .catch(() => setSystemStatus('unavailable'))
      .finally(() => window.clearTimeout(timeout));
    return () => { window.clearTimeout(timeout); controller.abort(); };
  }, []);

  return (
    <main className={loginStyles.page}>
      <div className={loginStyles.loginLayout}>
        <div className={loginStyles.loginColumn}>
          <div className={loginStyles.mobileLanguage}><ThemeControl compact /><LanguageSwitch /></div>
          <div className={loginStyles.systemStatus} data-state={systemStatus} role="status" aria-live="polite"><i aria-hidden="true" />{t(`login.system_${systemStatus}`)}</div>
          <LoginFormV2 onAuthenticated={onAuthenticated} />
          <small className={loginStyles.copyright}>© {new Date().getFullYear()} {t('login.copyrightOwner')}</small>
        </div>
        <section className={loginStyles.hero}>
          <LoginSystemPreview />
          <div className={loginStyles.language}><ThemeControl compact /><LanguageSwitch /></div>
        </section>
      </div>
    </main>
  );
}

export default function Home() {
  const { t } = useLanguage();
  const [session, setSession] = useState({ ready: false, token: '' });

  useEffect(() => {
    const token = getStoredToken();
    setSession({ ready: true, token });
  }, []);

  const handleSignOut = () => {
    clearAuthSession();
    setSession({ ready: true, token: '' });
  };

  useEffect(() => {
    window.addEventListener('3d-auth-expired', handleSignOut);
    return () => window.removeEventListener('3d-auth-expired', handleSignOut);
  }, []);

  if (!session.ready) {
    return <main className={loginStyles.sessionLoading}><span>3D</span><p>{t('common.loading')}</p></main>;
  }

  return session.token
    ? <AppShell token={session.token} onSignOut={handleSignOut} />
    : <LoginPage onAuthenticated={(token) => setSession({ ready: true, token })} />;
}
