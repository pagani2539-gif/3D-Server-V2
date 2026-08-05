import { useState } from 'react';
import { useLanguage } from '../lib/i18n';
import AppIcon from './AppIcon';
import styles from '../styles/LoginFormV2.module.css';

export default function LoginFormV2({ onAuthenticated }) {
  const { t } = useLanguage();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    if (!username.trim() || !password.trim()) { setError(t('login.required')); return; }
    setError(''); setIsSubmitting(true);
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3210';
      const headers = { 'Content-Type': 'application/json' };
      if (process.env.NEXT_PUBLIC_API_BASIC_AUTH) headers.Authorization = process.env.NEXT_PUBLIC_API_BASIC_AUTH;
      const response = await fetch(`${apiUrl}/auth/signIn`, { method: 'POST', headers, body: JSON.stringify({ username: username.trim(), password }) });
      const payload = await response.json().catch(() => ({}));
      const token = payload?.data?.token;
      if (!response.ok || !token) { setError(response.status === 401 ? t('login.invalid') : t('login.unavailable')); return; }
      const storage = remember ? window.localStorage : window.sessionStorage;
      storage.setItem('3d-scanner-token', token); onAuthenticated(token);
    } catch (requestError) { setError(t('login.unavailable')); } finally { setIsSubmitting(false); }
  }

  return (
    <section className={styles.loginCard} aria-labelledby="login-title">
      <div className={styles.loginHeader}><img src="/favicon.png" alt="3D" className={styles.loginMark} /><div><p className={styles.eyebrow}>{t('login.eyebrow')}</p><h1 id="login-title">{t('login.title')}</h1><p>{t('login.subtitle')}</p></div></div>
      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        <div className={styles.field}><label htmlFor="username">{t('login.username')}</label><input id="username" type="text" value={username} onChange={(event) => setUsername(event.target.value)} placeholder={t('login.usernamePlaceholder')} autoComplete="username" /></div>
        <div className={styles.field}><label htmlFor="password">{t('login.password')}</label><div className={styles.passwordField}><input id="password" type={showPassword ? 'text' : 'password'} value={password} onChange={(event) => setPassword(event.target.value)} placeholder={t('login.passwordPlaceholder')} autoComplete="current-password" /><button type="button" className={styles.passwordToggle} onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? t('login.hidePassword') : t('login.showPassword')}><AppIcon name={showPassword ? 'eyeOff' : 'eye'} size={16}/><span>{showPassword ? t('login.hidePassword') : t('login.showPassword')}</span></button></div></div>
        {error && <div className={styles.error} role="alert"><AppIcon name="alertTriangle" size={15}/><span>{error}</span></div>}
        <div className={styles.formMeta}><label className={styles.remember}><input type="checkbox" checked={remember} onChange={(event) => setRemember(event.target.checked)} /><span>{t('login.remember')}</span></label><button type="button" className={styles.forgot}><AppIcon name="help" size={14}/>{t('login.forgot')}</button></div>
        <button type="submit" className={styles.submit} disabled={isSubmitting} aria-busy={isSubmitting}>{isSubmitting ? t('login.authenticating') : t('login.submit')}<AppIcon name="login" size={16}/></button>
      </form>
      <p className={styles.secureNote}><AppIcon name="lock" size={13}/><span>{t('login.secure')}</span></p>
    </section>
  );
}
