import { useRef, useState } from 'react';
import { useLanguage } from '../lib/i18n';
import AppIcon from './AppIcon';
import styles from '../styles/FirstLoginPasswordChange.module.css';

export default function FirstLoginPasswordChange({ token, onCompleted, onSignOut }) {
  const { t } = useLanguage();
  const [newPassword, setNewPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const newPasswordRef = useRef(null);
  const confirmationRef = useRef(null);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    if (newPassword.length < 8) {
      setError(t('firstPassword.minimum'));
      newPasswordRef.current?.focus();
      return;
    }
    if (newPassword !== confirmation) {
      setError(t('firstPassword.mismatch'));
      confirmationRef.current?.focus();
      return;
    }

    setIsSubmitting(true);
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || '/backend';
      const response = await fetch(`${apiUrl}/user/change-password`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ newPassword }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || payload?.status >= 400 || payload?.data?.status >= 400) {
        setError(payload?.data?.message === 'new password must be different from temporary password'
          ? t('firstPassword.sameAsTemporary')
          : t('firstPassword.failed'));
        return;
      }
      onCompleted();
    } catch (_error) {
      setError(t('firstPassword.failed'));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className={styles.card} aria-labelledby="first-password-title">
      <div className={styles.icon}><AppIcon name="lock" size={25} /></div>
      <p className={styles.eyebrow}>{t('firstPassword.eyebrow')}</p>
      <h1 id="first-password-title">{t('firstPassword.title')}</h1>
      <p className={styles.description}>{t('firstPassword.description')}</p>
      <form onSubmit={handleSubmit} noValidate>
        <label htmlFor="first-new-password">{t('firstPassword.newPassword')}</label>
        <div className={styles.passwordField}>
          <input ref={newPasswordRef} id="first-new-password" type={showPassword ? 'text' : 'password'} value={newPassword} onChange={(event) => { setNewPassword(event.target.value); setError(''); }} autoComplete="new-password" disabled={isSubmitting} />
          <button type="button" onClick={() => setShowPassword((value) => !value)} disabled={isSubmitting} aria-label={showPassword ? t('login.hidePassword') : t('login.showPassword')}><AppIcon name={showPassword ? 'eyeOff' : 'eye'} size={16} /></button>
        </div>
        <small>{t('firstPassword.hint')}</small>
        <label htmlFor="first-confirm-password">{t('firstPassword.confirmPassword')}</label>
        <input ref={confirmationRef} id="first-confirm-password" type={showPassword ? 'text' : 'password'} value={confirmation} onChange={(event) => { setConfirmation(event.target.value); setError(''); }} autoComplete="new-password" disabled={isSubmitting} />
        {error && <div className={styles.error} role="alert"><AppIcon name="alertTriangle" size={15} /><span>{error}</span></div>}
        <button className={styles.submit} type="submit" disabled={isSubmitting}>{isSubmitting ? t('firstPassword.saving') : t('firstPassword.submit')}</button>
      </form>
      <button className={styles.signOut} type="button" onClick={onSignOut} disabled={isSubmitting}>{t('firstPassword.signOut')}</button>
    </section>
  );
}
