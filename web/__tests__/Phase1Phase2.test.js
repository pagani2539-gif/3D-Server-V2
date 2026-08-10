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

  it('switches the shared language control between Thai and English and persists the choice', async () => {
    renderWithLanguage(<LanguageSwitch />);
    expect(screen.getByRole('button', { name: 'ไทย' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'EN' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'EN' })).toHaveAttribute('aria-pressed', 'true'));
    await waitFor(() => expect(window.localStorage.getItem('3d-scanner-language')).toBe('en'));
    expect(document.documentElement.lang).toBe('en');
  });

  it('restores the saved language when the provider is mounted again', async () => {
    window.localStorage.setItem('3d-scanner-language', 'en');
    renderWithLanguage(<LanguageSwitch />);
    await waitFor(() => expect(screen.getByRole('button', { name: 'EN' })).toHaveAttribute('aria-pressed', 'true'));
  });

  it('submits credentials and stores the token in the current browser session by default', async () => {
    global.fetch.mockResolvedValue({ ok: true, status: 200, json: async () => ({ data: { token: 'test-token' } }) });
    const onAuthenticated = jest.fn();
    renderWithLanguage(<LoginFormV2 onAuthenticated={onAuthenticated} />);

    fireEvent.change(screen.getByLabelText('ชื่อผู้ใช้งาน'), { target: { value: 'operator' } });
    fireEvent.change(screen.getByLabelText('รหัสผ่าน'), { target: { value: 'secret' } });
    fireEvent.click(screen.getByRole('button', { name: 'เข้าสู่ระบบ' }));

    await waitFor(() => expect(onAuthenticated).toHaveBeenCalledWith('test-token'));
    expect(window.localStorage.getItem('3d-scanner-token')).toBeNull();
    expect(window.sessionStorage.getItem('3d-scanner-token')).toBe('test-token');
    expect(global.fetch).toHaveBeenCalledWith('/backend/auth/signIn', expect.objectContaining({ method: 'POST' }));
  });

  it('persists the token only when remember this device is selected', async () => {
    global.fetch.mockResolvedValue({ ok: true, status: 200, json: async () => ({ data: { token: 'remembered-token' } }) });
    renderWithLanguage(<LoginFormV2 onAuthenticated={jest.fn()} />);

    fireEvent.change(screen.getByLabelText('ชื่อผู้ใช้งาน'), { target: { value: 'operator' } });
    fireEvent.change(screen.getByLabelText('รหัสผ่าน'), { target: { value: 'secret' } });
    fireEvent.click(screen.getByRole('checkbox', { name: /จดจำอุปกรณ์นี้/ }));
    fireEvent.click(screen.getByRole('button', { name: 'เข้าสู่ระบบ' }));

    await waitFor(() => expect(window.localStorage.getItem('3d-scanner-token')).toBe('remembered-token'));
    expect(window.sessionStorage.getItem('3d-scanner-token')).toBeNull();
  });

  it('shows field-level validation and focuses the first invalid field', async () => {
    renderWithLanguage(<LoginFormV2 onAuthenticated={jest.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: 'เข้าสู่ระบบ' }));

    expect(await screen.findByText('กรุณากรอกชื่อผู้ใช้งาน')).toBeVisible();
    expect(screen.getByText('กรุณากรอกรหัสผ่าน')).toBeVisible();
    expect(screen.getByLabelText('ชื่อผู้ใช้งาน')).toHaveFocus();
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('uses a generic invalid-credentials error, keeps the username and clears the password', async () => {
    global.fetch.mockResolvedValue({ ok: false, status: 401, json: async () => ({ data: null }) });
    renderWithLanguage(<LoginFormV2 onAuthenticated={jest.fn()} />);
    const username = screen.getByLabelText('ชื่อผู้ใช้งาน');
    const password = screen.getByLabelText('รหัสผ่าน');

    fireEvent.change(username, { target: { value: 'operator' } });
    fireEvent.change(password, { target: { value: 'wrong-password' } });
    fireEvent.click(screen.getByRole('button', { name: 'เข้าสู่ระบบ' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('ชื่อผู้ใช้งานหรือรหัสผ่านไม่ถูกต้อง');
    expect(username).toHaveValue('operator');
    expect(password).toHaveValue('');
    await waitFor(() => expect(password).toHaveFocus());
  });
});
