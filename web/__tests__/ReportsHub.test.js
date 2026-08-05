import { fireEvent, render, screen } from '@testing-library/react';
import ReportsHub from '../components/ReportsHub';
import { LanguageProvider } from '../lib/i18n';

jest.mock('../components/TransactionReportView', () => function TrafficMock() { return <div>traffic-panel</div>; });
jest.mock('../components/ReportsView', () => function LprMock() { return <div>lpr-panel</div>; });
jest.mock('../components/VehicleClassReportView', () => function ClassMock() { return <div>class-panel</div>; });
jest.mock('../components/MeasurementReportView', () => function MeasurementMock() { return <div>measurement-panel</div>; });

describe('statistics report navigation', () => {
  beforeEach(() => {
    window.history.replaceState({}, '', '/');
    window.localStorage.clear();
  });

  test('exposes four domain tabs and defaults to traffic statistics', () => {
    render(<LanguageProvider><ReportsHub token="token" /></LanguageProvider>);
    const tabs = screen.getAllByRole('tab');
    expect(tabs).toHaveLength(4);
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('traffic-panel')).toBeInTheDocument();
  });

  test('keeps keyboard tab navigation and deep-links the selected report', () => {
    render(<LanguageProvider><ReportsHub token="token" /></LanguageProvider>);
    const tabs = screen.getAllByRole('tab');
    fireEvent.keyDown(tabs[0], { key: 'ArrowRight' });
    expect(screen.getByText('lpr-panel')).toBeInTheDocument();
    expect(new URL(window.location.href).searchParams.get('report')).toBe('lpr');
  });

});
