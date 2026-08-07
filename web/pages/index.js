import { useEffect, useState } from 'react';
import LoginFormV2 from '../components/LoginFormV2';
import LoginSystemPreview from '../components/LoginSystemPreview';
import AppShell from '../components/AppShell';
import { LanguageSwitch, useLanguage } from '../lib/i18n';
import loginStyles from '../styles/LoginPage.module.css';

function LoginPage({ onAuthenticated }) {
  const { t } = useLanguage();

  return (
    <main className={loginStyles.page}>
      <div className={loginStyles.loginLayout}>
        <div className={loginStyles.loginColumn}>
          <div className={loginStyles.systemStatus}><i />{t('dashboard.systemReady')}</div>
          <LoginFormV2 onAuthenticated={onAuthenticated} />
          <small className={loginStyles.copyright}>{t('login.copyright')}</small>
        </div>
        <section className={loginStyles.hero}>
          <LoginSystemPreview />
          <div className={loginStyles.language}><LanguageSwitch /></div>
        </section>
      </div>
    </main>
  );
}

export default function Home() {
  const { t } = useLanguage();
  const [session, setSession] = useState({ ready: false, token: '' });

  useEffect(() => {
    const token = window.localStorage.getItem('3d-scanner-token')
      || window.sessionStorage.getItem('3d-scanner-token')
      || '';
    setSession({ ready: true, token });
  }, []);

  const handleSignOut = () => {
    window.localStorage.removeItem('3d-scanner-token');
    window.sessionStorage.removeItem('3d-scanner-token');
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
