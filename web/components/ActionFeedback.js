import AppIcon from './AppIcon';
import styles from '../styles/DesignSystem.module.css';

const iconByStatus = {
  loading: 'refresh',
  success: 'circleCheck',
  error: 'circleX',
};

export default function ActionFeedback({ status = '', children }) {
  if (!status || !children) return null;
  const isError = status === 'error';
  return (
    <span className={`${styles.actionFeedback} ${styles[`actionFeedback-${status}`] || ''}`.trim()} role={isError ? 'alert' : 'status'} aria-live={isError ? 'assertive' : 'polite'}>
      <AppIcon name={iconByStatus[status] || 'info'} size={14}/>
      <span>{children}</span>
    </span>
  );
}
