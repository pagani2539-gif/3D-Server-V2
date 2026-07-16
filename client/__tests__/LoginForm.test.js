import { render, screen } from '@testing-library/react';
import LoginForm from '../components/LoginForm';

describe('LoginForm', () => {
  it('renders title and submit button', () => {
    render(<LoginForm />);

    // แก้ไขจาก 'sign in' เป็น 'ยินดีต้อนรับ' เพื่อให้ตรงกับ Heading ใน UI
    expect(screen.getByRole('heading', { name: /ยินดีต้อนรับ/i })).toBeInTheDocument();
    
    // แก้ไขจาก 'sign in' เป็น 'เข้าสู่ระบบ' เพื่อให้ตรงกับ Button ใน UI
expect(screen.getByRole('button', { name: /^เข้าสู่ระบบ$/i })).toBeInTheDocument();
  });
});