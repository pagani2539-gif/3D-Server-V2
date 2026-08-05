import React from 'react';
import { render } from '@testing-library/react';
import { useBodyScrollLock } from '../lib/bodyScrollLock';

function Lock({ locked }) {
  useBodyScrollLock(locked);
  return null;
}

describe('body scroll lock', () => {
  beforeEach(() => {
    document.body.style.overflow = 'auto';
  });

  afterEach(() => {
    document.body.style.overflow = '';
  });

  it('restores the page scroll after a modal closes', () => {
    const { rerender } = render(<Lock locked/>);

    expect(document.body.style.overflow).toBe('hidden');
    rerender(<Lock locked={false}/>);
    expect(document.body.style.overflow).toBe('auto');
  });

  it('keeps the page locked until all nested modal locks are released', () => {
    const { rerender } = render(<><Lock locked/><Lock locked/></>);

    expect(document.body.style.overflow).toBe('hidden');
    rerender(<><Lock locked={false}/><Lock locked/></>);
    expect(document.body.style.overflow).toBe('hidden');
    rerender(<><Lock locked={false}/><Lock locked={false}/></>);
    expect(document.body.style.overflow).toBe('auto');
  });
});
