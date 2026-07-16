import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { LanguageProvider, LanguageSwitch } from '../lib/i18n';
import LoginFormV2 from '../components/LoginFormV2';

function renderWithLanguage(component) {
  return render(<LanguageProvider>{component}</LanguageProvider>);
}

describe('Phase 1 and Phase 2 foundation', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    global.fetch = jest.fn();
  });

  it('switches the shared language control between Thai and English', () => {
    renderWithLanguage(<LanguageSwitch />);
    expect(screen.getByRole('button', { name: 'ไทย' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'EN' }));
    expect(screen.getByRole('button', { name: 'EN' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('submits credentials to the authentication API and stores the token', async () => {
    global.fetch.mockResolvedValue({ ok: true, status: 200, json: async () => ({ data: { token: 'test-token' } }) });
    const onAuthenticated = jest.fn();
    renderWithLanguage(<LoginFormV2 onAuthenticated={onAuthenticated} />);

    fireEvent.change(screen.getByLabelText('ชื่อผู้ใช้งาน'), { target: { value: 'operator' } });
    fireEvent.change(screen.getByLabelText('รหัสผ่าน'), { target: { value: 'secret' } });
    fireEvent.click(screen.getByRole('button', { name: 'เข้าสู่ระบบ' }));

    await waitFor(() => expect(onAuthenticated).toHaveBeenCalledWith('test-token'));
    expect(window.localStorage.getItem('3d-scanner-token')).toBe('test-token');
    expect(global.fetch).toHaveBeenCalledWith('http://localhost:3210/auth/signIn', expect.objectContaining({ method: 'POST' }));
  });
});
