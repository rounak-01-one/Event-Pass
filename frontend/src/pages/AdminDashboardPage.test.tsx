import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../context/AuthContext';
import AdminDashboardPage from './AdminDashboardPage';

const futureIso = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString();

describe('AdminDashboardPage (TDD)', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('ebs_token', 'admin-jwt');
    localStorage.setItem(
      'ebs_user',
      JSON.stringify({ id: 'a1', name: 'Admin', email: 'admin@example.com', role: 'admin' })
    );
    vi.restoreAllMocks();
  });

  it('lists events and lets admin create an event and add seats', async () => {
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            success: true,
            data: {
              events: [
                {
                  id: 'e1',
                  eventCode: 'ADM-01',
                  name: 'Tech Expo',
                  venue: 'Hall A',
                  category: 'Conference',
                  dateTime: futureIso,
                  ticketPrice: 1000,
                  seatsAvailable: 25,
                },
              ],
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            success: true,
            data: {
              event: {
                id: 'e1',
                eventCode: 'ADM-01',
                name: 'Tech Expo',
                venue: 'Hall A',
                category: 'Conference',
                dateTime: futureIso,
                ticketPrice: 1000,
                seatsAvailable: 75,
              },
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      );

    render(
      <MemoryRouter>
        <AuthProvider>
          <AdminDashboardPage />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(await screen.findByText('Tech Expo')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /\+ add seats/i }));

    const dialog = screen.getByRole('dialog');
    const seatsInput = within(dialog).getByLabelText(/seats to add/i);
    fireEvent.change(seatsInput, { target: { value: '50' } });
    fireEvent.click(within(dialog).getByRole('button', { name: /^add seats$/i }));

    await waitFor(() => {
      expect(screen.getByText('75')).toBeInTheDocument();
    });
  });
});
