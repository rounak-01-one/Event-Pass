import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../context/AuthContext';
import MyBookingsPage from './MyBookingsPage';

const futureIso = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString();
const pastIso = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();

describe('MyBookingsPage (TDD)', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('ebs_token', 'valid-jwt');
    localStorage.setItem(
      'ebs_user',
      JSON.stringify({ id: 'u1', name: 'Alice', email: 'alice@example.com', role: 'user' })
    );
    vi.restoreAllMocks();
  });

  it('shows cancel button only on eligible confirmed future bookings and updates state on cancel', async () => {
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            success: true,
            data: {
              bookings: [
                {
                  id: 'b1',
                  userId: 'u1',
                  eventId: 'e1',
                  tickets: 2,
                  totalPrice: 1000,
                  bookedAt: new Date().toISOString(),
                  status: 'confirmed',
                  event: {
                    id: 'e1',
                    eventCode: 'UP-01',
                    name: 'Upcoming Concert',
                    venue: 'Main Hall',
                    category: 'Concert',
                    dateTime: futureIso,
                    ticketPrice: 500,
                  },
                },
                {
                  id: 'b2',
                  userId: 'u1',
                  eventId: 'e2',
                  tickets: 1,
                  totalPrice: 200,
                  bookedAt: pastIso,
                  status: 'confirmed',
                  event: {
                    id: 'e2',
                    eventCode: 'PAST-01',
                    name: 'Past Show',
                    venue: 'Old Theater',
                    category: 'Theatre',
                    dateTime: pastIso,
                    ticketPrice: 200,
                  },
                },
                {
                  id: 'b3',
                  userId: 'u1',
                  eventId: 'e3',
                  tickets: 1,
                  totalPrice: 300,
                  bookedAt: new Date().toISOString(),
                  status: 'cancelled',
                  event: {
                    id: 'e3',
                    eventCode: 'CAN-01',
                    name: 'Cancelled Booking Show',
                    venue: 'Arena',
                    category: 'Sports',
                    dateTime: futureIso,
                    ticketPrice: 300,
                  },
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
              booking: {
                id: 'b1',
                userId: 'u1',
                eventId: 'e1',
                tickets: 2,
                totalPrice: 1000,
                bookedAt: new Date().toISOString(),
                status: 'cancelled',
              },
              seatsAvailable: 20,
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      );

    render(
      <MemoryRouter>
        <AuthProvider>
          <MyBookingsPage />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(await screen.findByText('Upcoming Concert')).toBeInTheDocument();
    expect(screen.getByText('Past Show')).toBeInTheDocument();
    expect(screen.getByText('Cancelled Booking Show')).toBeInTheDocument();

    // Only the upcoming confirmed booking gets an enabled Cancel button
    const cancelButtons = screen.getAllByRole('button', { name: /cancel booking/i });
    expect(cancelButtons).toHaveLength(1);

    fireEvent.click(cancelButtons[0]);

    // Confirm in dialog
    const confirmBtn = await screen.findByRole('button', { name: /yes, cancel booking/i });
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(screen.queryByRole('button', { name: /cancel booking/i })).not.toBeInTheDocument();
    });
  });
});
